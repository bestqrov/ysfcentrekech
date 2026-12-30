import { createReadStream, createWriteStream, promises as fs } from 'fs';
import path from 'path';
import { Readable, Transform } from 'stream';
import { pipeline } from 'stream/promises';
import { BSON, Db, MongoClient } from 'mongodb';
import { env } from '../../config/env';
import { rootPrisma } from '../../config/database';
import { ensureIndexes, ensurePhotoVersions } from '../../config/maintenance';
import { forgetAllUsers } from '../../middlewares/auth.middleware';
import { sendMail } from '../../utils/mailer';
import { publicUrl } from '../../auth/codes.service';
import { ensureDefaultCentre, forgetMainCentre } from '../centres/centres.service';
import { BackupError, BackupKind, Counts, Header, markImported, readBackup, readHeader, sameKey, verifyBackup, writeBackup } from './backup-file';
import { closeApp, openApp } from './maintenance-lock';

export { BackupError };
const DIR = path.resolve(env.BACKUP_DIR);
const EXT = '.arwabackup';
const HOUR = 3; // night backup, Moroccan time (see server.ts)
const DAY = 86_400_000;
const KEEP_DAYS = 30, KEEP_MONTHS = 12;
const TEMP = 'restoring_';
const MAX_IMPORT = 2 * 1024 ** 3;

// ---------------------------------------------------------------- one job at a time
interface Job { type: 'backup' | 'restore' | 'import'; step: string }
let job: Job | null = null;
let last: { type: Job['type']; ok: boolean; error?: string; at: string } | null = null;

const start = async <T>(type: Job['type'], step: string, fn: (step: (s: string) => void) => Promise<T>): Promise<T> => {
    if (job) throw new BackupError('Une opération est déjà en cours, attendez la fin');
    const mine: Job = job = { type, step };
    try {
        const result = await fn(s => { mine.step = s; });
        last = { type, ok: true, at: new Date().toISOString() };
        return result;
    } catch (e: any) {
        console.error(`Backup job "${type}" failed:`, e);
        const error = e instanceof BackupError ? e.message : e?.code === 'ENOSPC' ? 'Plus de place sur le serveur' : 'Opération impossible, réessayez';
        last = { type, ok: false, error, at: new Date().toISOString() };
        throw e;
    } finally { job = null; }
};

const withDb = async <T>(fn: (db: Db, client: MongoClient) => Promise<T>) => {
    const client = new MongoClient(env.DATABASE_URL, { maxPoolSize: 2, serverSelectionTimeoutMS: 15_000 });
    try { await client.connect(); return await fn(client.db(), client); } finally { await client.close(); }
};

// ---------------------------------------------------------------- files
const fileOf = (id: string) => {
    if (!/^[0-9TZ-]{10,40}-[a-z-]{3,20}$/.test(id)) throw new BackupError('Sauvegarde introuvable');
    return path.join(DIR, id + EXT);
};
export const existing = async (id: string) => {
    const file = fileOf(id);
    if (!await fs.stat(file).catch(() => null)) throw new BackupError('Sauvegarde introuvable');
    return file;
};
const newId = (kind: BackupKind) => `${new Date().toISOString().replace(/[:.]/g, '-')}-${kind}`;

interface Backup { id: string; at: string; kind: BackupKind; size: number; counts: Counts; usable: boolean; importedAt?: string }
const list = async (): Promise<Backup[]> => {
    const names = (await fs.readdir(DIR).catch(() => [] as string[])).filter(n => n.endsWith(EXT));
    const all = await Promise.all(names.map(async name => {
        try {
            const h: Header = await readHeader(path.join(DIR, name));
            return { id: name.slice(0, -EXT.length), at: h.at, kind: h.kind, size: (await fs.stat(path.join(DIR, name))).size, counts: h.counts, usable: sameKey(h), importedAt: h.importedAt };
        } catch { return null; }
    }));
    return all.filter((b): b is NonNullable<typeof b> => !!b).sort((a, b) => b.at.localeCompare(a.at));
};

// Everything for 30 days, then the first one of each month for a year. The newest always stays.
const prune = async () => {
    for (const n of await fs.readdir(DIR)) { // left by a server stopped in the middle
        const f = path.join(DIR, n);
        if (n.endsWith('.tmp') && Date.now() - (await fs.stat(f)).mtimeMs > DAY) await fs.rm(f, { force: true });
    }
    const all = await list();
    const age = (b: Backup) => Date.now() - Date.parse(b.importedAt || b.at);
    const months = new Set<string>();
    for (const b of [...all].reverse()) { // oldest first
        const month = b.at.slice(0, 7);
        const firstOfMonth = b.kind === 'auto' && !months.has(month);
        if (firstOfMonth) months.add(month);
        if (b === all[0] || age(b) < KEEP_DAYS * DAY || (firstOfMonth && age(b) < KEEP_MONTHS * 31 * DAY)) continue;
        await fs.unlink(fileOf(b.id)).catch(() => { });
    }
};

// Is the folder on a disk of its own? Otherwise each deploy starts with an empty one.
const isPermanent = async () => {
    if (process.platform !== 'linux') return true;
    const mounts = (await fs.readFile('/proc/self/mountinfo', 'utf8').catch(() => '')).split('\n').map(l => l.split(' ')[4]);
    return mounts.some(m => m && m !== '/' && (DIR === m || DIR.startsWith(`${m}/`)));
};

// ---------------------------------------------------------------- backup
const namesOf = async (db: Db) => (await db.listCollections({ type: 'collection' }, { nameOnly: true }).toArray())
    .map(c => c.name).filter(n => !n.startsWith('system.') && !n.startsWith(TEMP) && n !== 'account_codes').sort();

// All collections as they were at one moment (a payment is never saved without its receipt line)
async function* records(db: Db, client: MongoClient, snapshot: boolean) {
    const session = client.startSession(snapshot ? { snapshot: true } : {});
    try {
        for (const name of await namesOf(db)) {
            yield { collection: name };
            for await (const doc of db.collection(name).find({}, { raw: true, session })) yield { doc: doc as unknown as Uint8Array };
        }
    } finally { await session.endSession(); }
}

const create = async (kind: BackupKind) => {
    await fs.mkdir(DIR, { recursive: true, mode: 0o700 });
    const id = newId(kind), file = fileOf(id), temp = `${file}.tmp`;
    try {
        await withDb(async (db, client) => {
            try { await writeBackup(temp, kind, records(db, client, true)); } catch (e: any) {
                if (e?.code === 'ENOSPC') throw e;
                console.warn('Backup without snapshot:', e?.message); // not offered by every MongoDB plan
                await writeBackup(temp, kind, records(db, client, false));
            }
        });
        await verifyBackup(temp); // only a file that can be read back counts
        await fs.rename(temp, file);
    } finally { await fs.rm(temp, { force: true }); }
    return id;
};

export const backupNow = (kind: 'auto' | 'manual') => start('backup', 'Sauvegarde en cours', async () => {
    const id = await create(kind);
    await prune();
    return id;
});

// ---------------------------------------------------------------- restore
const BATCH_DOCS = 500, BATCH_BYTES = 8 * 1024 * 1024;

export const restore = (id: string) => start('restore', 'Vérification de la sauvegarde', async step => {
    const file = await existing(id);
    await verifyBackup(file);
    step('Sauvegarde des données actuelles');
    await closeApp(); // nobody writes from here on
    try {
        await create('before-restore');
        step('Restauration des données');
        await withDb(async db => {
            const dropTemp = async () => { for (const c of await db.listCollections({}, { nameOnly: true }).toArray()) if (c.name.startsWith(TEMP)) await db.dropCollection(c.name); };
            await dropTemp();
            try {
                // The super admin of today stays as is
                const owners = await db.collection('users').find({ role: 'SUPER_ADMIN' }, { promoteValues: false }).toArray();
                const ownerKeys = new Set(owners.flatMap(o => [String(o._id), String(o.email)]));
                const loaded: string[] = [];
                let batch: any[] = [], bytes = 0, name = '', firstCentre: { id: any; at: number } | null = null;
                const flush = async () => { if (batch.length) await db.collection(TEMP + name).insertMany(batch, { ordered: false }); batch = []; bytes = 0; };
                for await (const { collection, doc } of readBackup(file)) {
                    if (!doc) { await flush(); name = collection; loaded.push(name); await db.createCollection(TEMP + name); continue; }
                    const record = BSON.deserialize(doc, { promoteValues: false }); // numbers keep their exact type
                    if (name === 'users' && (String(record.role) === 'SUPER_ADMIN' || ownerKeys.has(String(record._id)) || ownerKeys.has(String(record.email)))) continue;
                    if (name === 'centres') { const at = +new Date(record.createdAt); if (!firstCentre || at < firstCentre.at) firstCentre = { id: record._id, at }; }
                    batch.push(record); bytes += doc.length;
                    if (batch.length >= BATCH_DOCS || bytes >= BATCH_BYTES) await flush();
                }
                await flush();
                if (!loaded.includes('users') || !firstCentre) throw new BackupError('Cette sauvegarde est vide');
                if (owners.length) await db.collection(TEMP + 'users').insertMany(owners.map(o => ({ ...o, centreId: firstCentre!.id })));
                // Same indexes as now
                const now = await namesOf(db);
                for (const c of loaded.filter(c => now.includes(c))) {
                    const indexes = (await db.collection(c).indexes()).filter(i => i.name !== '_id_').map(({ v, ns, ...i }: any) => i);
                    if (indexes.length) await db.collection(TEMP + c).createIndexes(indexes);
                }
                // Until here the data in use was not touched
                step('Mise en place');
                for (const c of loaded) await db.collection(TEMP + c).rename(c, { dropTarget: true });
                for (const c of now) if (!loaded.includes(c)) await db.collection(c).deleteMany({}); // did not exist yet at that date
                await db.collection('account_codes').deleteMany({}); // recovery links sent before
            } finally { await dropTemp().catch(() => { }); }
        });
        forgetMainCentre();
        forgetAllUsers();
        // What a start of the server does, for a backup made by an older version
        await ensureDefaultCentre();
        await ensurePhotoVersions();
        await ensureIndexes();
    } finally { openApp(); }
});

// ---------------------------------------------------------------- import of a downloaded file
export const importBackup = (input: Readable) => start('import', 'Vérification du fichier', async () => {
    await fs.mkdir(DIR, { recursive: true, mode: 0o700 });
    const id = newId('import'), file = fileOf(id), temp = `${file}.tmp`;
    let size = 0;
    const limit = new Transform({ transform(chunk, _e, cb) { size += chunk.length; cb(size > MAX_IMPORT ? new BackupError('Fichier trop grand') : null, chunk); } });
    try {
        await pipeline(input, limit, createWriteStream(temp, { mode: 0o600 }));
        await verifyBackup(temp);
        await markImported(temp);
        await fs.rename(temp, file);
    } finally { await fs.rm(temp, { force: true }); }
    return id;
});

export const download = async (id: string) => {
    const file = await existing(id);
    return { stream: createReadStream(file), size: (await fs.stat(file)).size, name: `sauvegarde-${id}${EXT}` };
};

// ---------------------------------------------------------------- page and night job
export const status = () => ({ job, last });
export const overview = async () => {
    const [backups, students, payments, permanent] = await Promise.all([
        list(), rootPrisma.student.count({ where: { OR: [{ archivedAt: null }, { archivedAt: { isSet: false } }] } }), rootPrisma.payment.count(), isPermanent(),
    ]);
    const newest = backups.find(b => b.kind !== 'import');
    return { backups, now: { students, payments }, permanent, hasKey: !!env.BACKUP_KEY, late: !newest || Date.now() - Date.parse(newest.at) > 26 * 3_600_000, ...status() };
};

const lastSlot = (now = new Date()) => {
    const slot = new Date(now);
    slot.setHours(HOUR, 0, 0, 0);
    if (slot > now) slot.setDate(slot.getDate() - 1);
    return slot;
};
let retryAt = 0, toldSlot = 0;
export const nightCheck = async () => {
    const slot = lastSlot().getTime();
    if (job || Date.now() < retryAt || (await list()).some(b => b.kind === 'auto' && Date.parse(b.at) >= slot)) return;
    try { await backupNow('auto'); } catch {
        retryAt = Date.now() + 3_600_000;
        if (toldSlot === slot) return;
        toldSlot = slot;
        const owners = await rootPrisma.user.findMany({ where: { role: 'SUPER_ADMIN' }, select: { email: true } });
        for (const o of owners) await sendMail({
            to: o.email, subject: 'Sauvegarde automatique échouée',
            lines: ['La sauvegarde de cette nuit a échoué. Une nouvelle tentative est faite chaque heure.', last?.error || ''],
            button: { label: 'Voir les sauvegardes', url: `${publicUrl()}/sauvegardes` },
        });
    }
};
// At 3:00, or as soon as the server runs again after that
export const scheduleBackups = () => {
    const check = () => { nightCheck().catch(e => console.error('Night backup check failed:', e)); };
    setTimeout(check, 60_000).unref();
    setInterval(check, 5 * 60_000).unref();
};
