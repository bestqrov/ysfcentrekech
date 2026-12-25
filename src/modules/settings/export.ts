import { Response } from 'express';
import { Prisma } from '@prisma/client';
import prisma from '../../config/database';
import { AuthRequest } from '../../middlewares/auth.middleware';
import { sendError } from '../../utils/response';

// GET /settings/export -> every record of the centre as one JSON file.
// Without passwords, photos and uploaded files (they would make it hundreds of MB).
const LEFT_OUT = new Set(['password', 'photo', 'photoVersion', 'fileData', 'data']);

export const exportCentre = async (_req: AuthRequest, res: Response): Promise<void> => {
    try {
        const collections: Record<string, any[]> = {};
        for (const model of Prisma.dmmf.datamodel.models) {
            if (!model.fields.some(f => f.name === 'centreId')) continue;
            const omit = Object.fromEntries(model.fields.filter(f => LEFT_OUT.has(f.name)).map(f => [f.name, true]));
            const client = (prisma as any)[model.name[0].toLowerCase() + model.name.slice(1)];
            const rows = await client.findMany({
                ...(Object.keys(omit).length ? { omit } : {}),
                // The maintenance account is never shown to a centre
                ...(model.name === 'User' ? { where: { role: { not: 'SUPER_ADMIN' } } } : {}),
            });
            collections[model.dbName || model.name] = rows;
        }
        const date = new Date().toISOString();
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="sauvegarde-${date.slice(0, 10)}.json"`);
        res.send(JSON.stringify({ exportedAt: date, version: 1, collections }, null, 1));
    } catch (error: any) {
        sendError(res, error.message, 'Failed to export', 500);
    }
};
