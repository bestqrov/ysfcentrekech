import { Prisma } from '@prisma/client';
import { rootPrisma } from '../../config/database';

// One school uses the app: the oldest centre (YOUMED). The centreId of the records
// stays, but accounts of any other centre are refused.
let mainId: Promise<string | null> | null = null;
export const mainCentreId = () => {
    mainId = mainId || rootPrisma.centre.findFirst({ orderBy: { createdAt: 'asc' }, select: { id: true } }).then(c => {
        if (!c) mainId = null; // not created yet
        return c?.id || null;
    }).catch(e => { mainId = null; throw e; });
    return mainId;
};

export const forgetMainCentre = () => { mainId = null; };

// ---------------------------------------------------------------------------
// Startup: before multi-centre, the database held one school (YouMed). Create
// its centre once and attach every record that has no centre yet to it.
// Runs at each start (cheap: only touches documents without centreId).
// ---------------------------------------------------------------------------
export const ensureDefaultCentre = async () => {
    let centre = await rootPrisma.centre.findFirst({ orderBy: { createdAt: 'asc' } });
    if (!centre) {
        const settings = await rootPrisma.settings.findFirst();
        centre = await rootPrisma.centre.create({
            data: { name: settings?.schoolName || 'YOUMED Académie Privée', status: 'ACTIVE', plan: 'PRO', phone: settings?.phone, city: settings?.city },
        });
        console.log(`🏫 Default centre created: ${centre.name} (${centre.id})`);
    }

    const collections = Prisma.dmmf.datamodel.models
        .filter(m => m.name !== 'Centre' && m.fields.some(f => f.name === 'centreId'))
        .map(m => m.dbName || m.name);
    let total = 0;
    for (const collection of collections) {
        const res: any = await rootPrisma.$runCommandRaw({
            update: collection,
            updates: [{ q: { centreId: { $exists: false } }, u: { $set: { centreId: { $oid: centre.id } } }, multi: true }],
        });
        total += Number(res?.nModified || 0);
    }
    if (total) console.log(`🏫 ${total} records attached to centre ${centre.name}`);
    return centre;
};

export const centreSummary = async (id: string) => rootPrisma.centre.findUnique({ where: { id }, select: { id: true, name: true } });
