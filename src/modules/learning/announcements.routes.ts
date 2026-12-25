import { Router, Response } from 'express';
import prisma from '../../config/database';
import { authMiddleware, AuthRequest } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';
import { sendSuccess, sendError } from '../../utils/response';
import { listAnnouncements, createAnnouncement } from './learning.service';

// Notifications sent by the administration (admin + secretary)
const router = Router();
router.use(authMiddleware);
router.use(roleMiddleware('ADMIN', 'SECRETARY'));

router.get('/', async (_req: AuthRequest, res: Response) => {
    try { sendSuccess(res, await listAnnouncements('ADMIN')); } catch (e: any) { sendError(res, e.message, 'Failed', 500); }
});
router.post('/', roleMiddleware('ADMIN'), async (req: AuthRequest, res: Response) => {
    try { sendSuccess(res, await createAnnouncement({ ...req.body, authorName: req.user?.name }), 'Notification envoyée', 201); }
    catch (e: any) { sendError(res, e.message, 'Failed', 400); }
});
router.delete('/:id', roleMiddleware('ADMIN'), async (req: AuthRequest, res: Response) => {
    try { await prisma.announcement.delete({ where: { id: req.params.id } }); sendSuccess(res, null, 'Supprimée'); }
    catch (e: any) { sendError(res, e.message, 'Failed', 400); }
});

export default router;
