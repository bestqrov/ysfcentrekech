import { Prisma } from '@prisma/client';
import { rootPrisma } from './database';

// Photos saved before photoVersion existed get one (the URL needs it). Done in
// the database, without loading the pictures. Idempotent.
export const ensurePhotoVersions = async () => {
    const res: any = await rootPrisma.$runCommandRaw({
        update: 'students',
        updates: [{
            q: { photo: { $type: 'string', $ne: '' }, photoVersion: { $exists: false } },
            u: [{ $set: { photoVersion: { $concat: ['v', { $toString: { $toLong: { $ifNull: ['$updatedAt', '$$NOW'] } } }] } } }],
            multi: true,
        }],
    });
    if (res?.nModified) console.log(`🖼️  ${res.nModified} photo version(s) set`);
};

// Indexes for the lookups made on every request (the deploy does not run
// `prisma db push`, so they are created here). createIndexes is a no-op when
// an index already exists.
export const ensureIndexes = async () => {
    const extra: Record<string, Record<string, 1>[]> = {
        students: [{ cardCode: 1 }, { profileToken: 1 }, { familyToken: 1 }],
        teachers: [{ profileToken: 1 }],
        users: [{ email: 1 }],
        payments: [{ studentId: 1 }],
        certificates: [{ token: 1 }],
        monthly_tuitions: [{ studentId: 1, month: 1 }],
    };
    // Recovery codes: looked up by hash, which must stay unique
    const unique: Record<string, string> = { account_codes: 'codeHash' };
    for (const [c, field] of Object.entries(unique)) {
        try {
            await rootPrisma.$runCommandRaw({ createIndexes: c, indexes: [{ key: { [field]: 1 }, name: `yk_${field}`, unique: true }] });
        } catch (e: any) { console.warn(`Index creation skipped for ${c}: ${e.message?.slice(-120)}`); }
    }
    const collections = Prisma.dmmf.datamodel.models
        .filter(m => m.fields.some(f => f.name === 'centreId'))
        .map(m => m.dbName || m.name);
    for (const c of collections) {
        const keys = [{ centreId: 1 }, ...(extra[c] || [])] as Record<string, 1>[];
        try {
            await rootPrisma.$runCommandRaw({
                createIndexes: c,
                indexes: keys.map(key => ({ key, name: `yk_${Object.keys(key).join('_')}` })),
            });
        } catch (e: any) {
            console.warn(`Index creation skipped for ${c}: ${e.message?.slice(-120)}`);
        }
    }
};
