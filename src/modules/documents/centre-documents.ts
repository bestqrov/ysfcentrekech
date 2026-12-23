import { Router, Request, Response } from 'express';
import prisma, { rootPrisma } from '../../config/database';
import { sign, verifyPhotoSignature, decodeDataUrl } from '../../utils/photos';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';
import { sendSuccess, sendError } from '../../utils/response';

// Centre documents (one per kind) — today the official holiday calendar
// (PDF / image) shown to teachers, students and parents. The file is served
// through a signed link, like photos, so <a>/<img> work without the token.
const KIND = 'HOLIDAY_CALENDAR';
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = /^(application\/pdf|image\/(png|jpe?g|webp))$/;

const linkOf = (doc: { id: string; createdAt: Date }) => {
    const version = String(doc.createdAt.getTime());
    return `/api/files/doc/${doc.id}/${version}?k=${sign(`doc:${doc.id}`, version)}`;
};

// Metadata + link for the current centre (null when none uploaded)
export const holidayCalendarInfo = async () => {
    const doc = await prisma.centreDocument.findFirst({
        where: { kind: KIND },
        select: { id: true, fileName: true, mimeType: true, size: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
    });
    return doc ? { fileName: doc.fileName, mimeType: doc.mimeType, size: doc.size, uploadedAt: doc.createdAt, url: linkOf(doc) } : null;
};

// ---- Admin: upload / replace / remove (mounted on /settings/holiday-calendar) ----
export const holidayCalendarAdmin = Router();
holidayCalendarAdmin.use(authMiddleware, roleMiddleware('ADMIN'));

holidayCalendarAdmin.get('/', async (_req: Request, res: Response) => {
    try { sendSuccess(res, await holidayCalendarInfo()); } catch (e: any) { sendError(res, e.message, 'Failed', 500); }
});

holidayCalendarAdmin.put('/', async (req: Request, res: Response) => {
    try {
        const file = decodeDataUrl(String(req.body?.fileData || ''));
        const fileName = String(req.body?.fileName || 'calendrier').slice(0, 120);
        if (!file || !ALLOWED.test(file.mimeType)) { sendError(res, 'Fichier PDF ou image (PNG, JPG) attendu', 'Validation error', 400); return; }
        if (file.buffer.length > MAX_BYTES) { sendError(res, 'Fichier trop lourd (5 Mo maximum)', 'Validation error', 400); return; }
        await prisma.centreDocument.deleteMany({ where: { kind: KIND } });
        await prisma.centreDocument.create({
            data: { kind: KIND, fileName, mimeType: file.mimeType, size: file.buffer.length, data: file.buffer.toString('base64') },
        });
        sendSuccess(res, await holidayCalendarInfo(), 'Calendrier enregistré');
    } catch (e: any) { sendError(res, e.message, 'Failed to save calendar', 500); }
});

holidayCalendarAdmin.delete('/', async (_req: Request, res: Response) => {
    try { await prisma.centreDocument.deleteMany({ where: { kind: KIND } }); sendSuccess(res, null, 'Supprimé'); }
    catch (e: any) { sendError(res, e.message, 'Failed', 500); }
});

// ---- Signed file link: GET /api/files/doc/:id/:version?k=... ----
export const centreFilesRouter = Router();
centreFilesRouter.get('/doc/:id/:version', async (req: Request, res: Response) => {
    const { id, version } = req.params;
    if (!/^[a-f0-9]{24}$/.test(id) || !verifyPhotoSignature(`doc:${id}`, version, String(req.query.k || ''))) { res.status(404).end(); return; }
    try {
        const doc = await rootPrisma.centreDocument.findUnique({ where: { id } });
        if (!doc || String(doc.createdAt.getTime()) !== version) { res.status(404).end(); return; }
        res.setHeader('Content-Type', doc.mimeType);
        res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(doc.fileName)}"`);
        res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
        res.send(Buffer.from(doc.data, 'base64'));
    } catch { res.status(500).end(); }
});
