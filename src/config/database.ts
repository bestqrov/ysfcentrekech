import { PrismaClient } from '@prisma/client';
import { currentCentreId } from './tenant';

// Unscoped client: sees every centre. Only for startup jobs and platform code
// (centre sign-up, backfill) — application code imports the default export.
export const rootPrisma = new PrismaClient({
    log: ['query', 'info', 'warn', 'error'],
});

// Operations whose `where` is limited to the current centre
const WHERE_OPS = new Set([
    'findMany', 'findFirst', 'findFirstOrThrow', 'findUnique', 'findUniqueOrThrow',
    'count', 'aggregate', 'groupBy', 'update', 'updateMany', 'delete', 'deleteMany', 'upsert',
]);

// Models that are not owned by a centre
const GLOBAL_MODELS = new Set(['Centre']);

// Multi-centre scoping: while a request runs for a centre (see ./tenant.ts),
// every read / update / delete is filtered on centreId and every create is
// stamped with it, so one centre can never see or change another's data.
const prisma = rootPrisma.$extends({
    name: 'centre-scope',
    query: {
        $allModels: {
            async $allOperations({ model, operation, args, query }) {
                const centreId = currentCentreId();
                if (!centreId || GLOBAL_MODELS.has(model)) return query(args);
                const a: any = args ?? {};
                if (WHERE_OPS.has(operation)) a.where = { ...(a.where || {}), centreId };
                if (operation === 'create') a.data = { ...(a.data || {}), centreId };
                if (operation === 'createMany') {
                    a.data = (Array.isArray(a.data) ? a.data : [a.data]).map((d: any) => ({ ...d, centreId }));
                }
                if (operation === 'upsert') a.create = { ...(a.create || {}), centreId };
                return query(a);
            },
        },
    },
});

export default prisma;
