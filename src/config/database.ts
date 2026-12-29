import { PrismaClient } from '@prisma/client';
import { currentCentreId } from './tenant';
import { preparePhotoWrite, rewritePhotos } from '../utils/photos';

// Unscoped client: sees every centre. Only for startup jobs and platform code
// (centre sign-up, backfill) — application code imports the default export.
export const rootPrisma = new PrismaClient({
    // Logging every query slows the server and floods the logs: development only
    log: process.env.NODE_ENV === 'production' ? ['warn', 'error'] : ['query', 'info', 'warn', 'error'],
    // Student / teacher photos (base64) are never loaded unless asked for explicitly — see src/utils/photos.ts
    omit: { student: { photo: true }, teacher: { photo: true } },
});

// Operations whose `where` is limited to the current centre
const WHERE_OPS = new Set([
    'findMany', 'findFirst', 'findFirstOrThrow', 'findUnique', 'findUniqueOrThrow',
    'count', 'aggregate', 'groupBy', 'update', 'updateMany', 'delete', 'deleteMany', 'upsert',
]);

// Models that are not owned by a centre
const GLOBAL_MODELS = new Set(['Centre', 'AccountCode']);

// Multi-centre scoping: while a request runs for a centre (see ./tenant.ts),
// every read / update / delete is filtered on centreId and every create is
// stamped with it, so one centre can never see or change another's data.
// Also: student photos are written with their version and returned as links.
const prisma = rootPrisma.$extends({
    name: 'centre-scope',
    query: {
        $allModels: {
            async $allOperations({ model, operation, args, query }) {
                const a: any = args ?? {};
                if (model === 'Student' || model === 'Teacher') {
                    if ('data' in a) a.data = Array.isArray(a.data) ? a.data.map(preparePhotoWrite) : preparePhotoWrite(a.data);
                    if (operation === 'upsert') { a.create = preparePhotoWrite(a.create); a.update = preparePhotoWrite(a.update); }
                }
                const centreId = currentCentreId();
                if (!centreId || GLOBAL_MODELS.has(model)) return rewritePhotos(await query(a));
                if (WHERE_OPS.has(operation)) a.where = { ...(a.where || {}), centreId };
                // A record never changes centre: drop any centreId sent in an update
                // (some services pass the request body straight through)
                const strip = (d: any) => { if (d && typeof d === 'object' && 'centreId' in d) { const { centreId: _x, ...rest } = d; return rest; } return d; };
                if (operation === 'update' || operation === 'updateMany') a.data = strip(a.data);
                if (operation === 'upsert') a.update = strip(a.update);
                if (operation === 'create') a.data = { ...(a.data || {}), centreId };
                if (operation === 'createMany') {
                    a.data = (Array.isArray(a.data) ? a.data : [a.data]).map((d: any) => ({ ...d, centreId }));
                }
                if (operation === 'upsert') a.create = { ...(a.create || {}), centreId };
                // Photos leave as signed links, never as base64 (any model: includes carry students)
                return rewritePhotos(await query(a));
            },
        },
    },
});

export default prisma;
