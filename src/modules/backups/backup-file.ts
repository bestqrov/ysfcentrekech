import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from 'crypto';
import { createReadStream, createWriteStream, promises as fs } from 'fs';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { createGunzip, createGzip } from 'zlib';
import { BSON } from 'mongodb';
import { env } from '../../config/env';

// One backup = one file: a readable header (1 KB of JSON), then every record as it
// is in the database (BSON), compressed and encrypted (AES-256-GCM).

export type BackupKind = 'auto' | 'manual' | 'before-restore' | 'import';
export interface Counts { students: number; payments: number; records: number }
export interface Header { v: 1; at: string; kind: BackupKind; counts: Counts; key: string; iv: string; tag: string; importedAt?: string }
export class BackupError extends Error {}

const HEADER = 1024;
const MAGIC = 'ARWABACKUP ';
// Files written before BACKUP_KEY was set used JWT_SECRET: still readable
const secrets = [env.BACKUP_KEY, env.JWT_SECRET].filter(Boolean).map(s => scryptSync(s, 'arwaeduc-backup', 32));
const idOf = (secret: Buffer) => createHash('sha256').update(secret).digest('hex').slice(0, 12);
const secretOf = (h: Header) => secrets.find(s => idOf(s) === h.key);

const writeHeader = async (file: string, header: Header) => {
    const handle = await fs.open(file, 'r+');
    try {
        await handle.write(Buffer.from((MAGIC + JSON.stringify(header)).padEnd(HEADER)), 0, HEADER, 0);
        await handle.sync();
    } finally { await handle.close(); }
};

export const readHeader = async (file: string): Promise<Header> => {
    const handle = await fs.open(file, 'r');
    try {
        const { buffer } = await handle.read(Buffer.alloc(HEADER), 0, HEADER, 0);
        const text = buffer.toString();
        if (!text.startsWith(MAGIC)) throw new Error();
        const h = JSON.parse(text.slice(MAGIC.length));
        if (h.v !== 1 || Number.isNaN(Date.parse(h.at))) throw new Error();
        return h;
    } catch { throw new BackupError("Ce fichier n'est pas une sauvegarde valide"); } finally { await handle.close(); }
};
export const markImported = async (file: string) => writeHeader(file, { ...await readHeader(file), kind: 'import', importedAt: new Date().toISOString() });
export const sameKey = (h: Header) => !!secretOf(h);

// Body: 'C' + { name } starts a collection, 'D' + a record, 'E' + { records } ends the file
const frame = (type: 'C' | 'D' | 'E', doc: Uint8Array) => Buffer.concat([Buffer.from(type), doc]);

export const writeBackup = async (file: string, kind: BackupKind, source: AsyncIterable<{ collection: string } | { doc: Uint8Array }>) => {
    const at = new Date().toISOString();
    const counts: Counts = { students: 0, payments: 0, records: 0 };
    let current = '';
    async function* body() {
        for await (const item of source) {
            if ('collection' in item) { current = item.collection; yield frame('C', BSON.serialize({ name: current })); continue; }
            counts.records++;
            if (current === 'payments') counts.payments++;
            if (current === 'students' && !BSON.deserialize(item.doc).archivedAt) counts.students++;
            yield frame('D', item.doc);
        }
        yield frame('E', BSON.serialize({ records: counts.records }));
    }
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', secrets[0], iv);
    await fs.writeFile(file, Buffer.alloc(HEADER, ' '), { mode: 0o600 });
    await pipeline(Readable.from(body(), { objectMode: false }), createGzip(), cipher, createWriteStream(file, { flags: 'r+', start: HEADER }));
    await writeHeader(file, { v: 1, at, kind, counts, key: idOf(secrets[0]), iv: iv.toString('hex'), tag: cipher.getAuthTag().toString('hex') });
};

// Every record of a backup. Throws at the end when the file was changed or cut,
// so check a file with verifyBackup() before using what it gives.
export async function* readBackup(file: string): AsyncGenerator<{ collection: string; doc: Buffer | null }> {
    const header = await readHeader(file);
    const secret = secretOf(header);
    if (!secret) throw new BackupError('Sauvegarde chiffrée avec une autre clé (BACKUP_KEY)');
    const decipher = createDecipheriv('aes-256-gcm', secret, Buffer.from(header.iv, 'hex'));
    decipher.setAuthTag(Buffer.from(header.tag, 'hex'));
    const out = createGunzip();
    const done = pipeline(createReadStream(file, { start: HEADER }), decipher, out);
    done.catch(() => { }); // reported below, through the stream
    let parts: Buffer[] = [], waiting = 0, needed = 5; // joined only once a whole record is there
    let collection = '', records = 0, ended = false;
    for await (const chunk of out) {
        parts.push(chunk); waiting += chunk.length;
        if (waiting < needed) continue;
        const rest = Buffer.concat(parts);
        let pos = 0;
        needed = 5;
        while (rest.length - pos >= 5) {
            const size = rest.readInt32LE(pos + 1);
            if (size < 5) throw new BackupError('Sauvegarde abîmée');
            if (rest.length - pos < 1 + size) { needed = 1 + size; break; }
            const type = String.fromCharCode(rest[pos]);
            const doc = Buffer.from(rest.subarray(pos + 1, pos + 1 + size));
            pos += 1 + size;
            if (type === 'C') { collection = BSON.deserialize(doc).name; yield { collection, doc: null }; }
            else if (type === 'D') { records++; yield { collection, doc }; }
            else ended = BSON.deserialize(doc).records === records;
        }
        parts = [rest.subarray(pos)]; waiting = rest.length - pos;
    }
    await done;
    if (!ended || waiting) throw new BackupError('Sauvegarde incomplète');
}

export const verifyBackup = async (file: string) => {
    try { for await (const _ of readBackup(file)) { /* reading is the check */ } } catch (e) {
        throw e instanceof BackupError ? e : new BackupError('Sauvegarde abîmée ou modifiée');
    }
};
