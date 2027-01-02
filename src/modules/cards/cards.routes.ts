import { Router, Request, Response } from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';
import { secretaryPermission } from '../../middlewares/permission.middleware';
import { sendSuccess, sendError } from '../../utils/response';
import { getCards } from './cards.service';
import { scanCard, todayScans } from './scan.service';
import { getTeacherCards } from './cards.service';
import { normalizeCardCode, isTeacherCardCode } from '../../utils/token';
import prisma from '../../config/database';
import { checkIn } from '../teacher-attendance/teacher-attendance.service';
import { photoLinkOf } from '../../utils/photos';
import { AuthRequest } from '../../middlewares/auth.middleware';

const router = Router();
router.use(authMiddleware);
router.use(roleMiddleware('ADMIN', 'SECRETARY'));

// POST /cards { ids?: string[] } -> card data (codes are created when missing)
router.post('/', secretaryPermission('eleves'), async (req: Request, res: Response) => {
    try {
        const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((x: any) => typeof x === 'string') : undefined;
        sendSuccess(res, await getCards(ids));
    } catch (e: any) { sendError(res, e.message, 'Failed to load cards', 500); }
});

// POST /cards/scan { code } -> payment status, current session (presence marked), alerts
router.post('/scan', secretaryPermission('pointage'), async (req: AuthRequest, res: Response) => {
    try {
        const code = String(req.body?.code || '').trim();
        if (!code) { sendError(res, 'code is required', 'Validation error', 400); return; }
        // Teacher card (YP-…): record his check-in for the session starting now
        const normalized = normalizeCardCode(code);
        if (isTeacherCardCode(normalized)) {
            const teacher = await prisma.teacher.findFirst({ where: { cardCode: normalized } });
            if (!teacher) { sendError(res, 'Carte inconnue', 'Not found', 404); return; }
            const r = await checkIn(teacher.id, 'CARD', req.user?.name);
            sendSuccess(res, { kind: 'TEACHER', teacher: { id: teacher.id, name: teacher.name, photo: photoLinkOf(teacher) }, ...r });
            return;
        }
        const result = await scanCard(code, { source: 'ENTRY', byUserId: req.user?.id, byName: req.user?.name });
        if (!result.found) { sendError(res, 'Carte inconnue', 'Not found', 404); return; }
        sendSuccess(res, result);
    } catch (e: any) { sendError(res, e.message, 'Scan failed', 500); }
});

// POST /cards/teachers { ids?: string[] } -> teacher card data (ADMIN; codes created when missing)
router.post('/teachers', roleMiddleware('ADMIN'), async (req: Request, res: Response) => {
    try {
        const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((x: any) => typeof x === 'string') : undefined;
        sendSuccess(res, await getTeacherCards(ids));
    } catch (e: any) { sendError(res, e.message, 'Failed to load cards', 500); }
});

// GET /cards/scans/today -> today's scan log
router.get('/scans/today', secretaryPermission('pointage'), async (_req: Request, res: Response) => {
    try { sendSuccess(res, await todayScans()); } catch (e: any) { sendError(res, e.message, 'Failed', 500); }
});

export default router;
