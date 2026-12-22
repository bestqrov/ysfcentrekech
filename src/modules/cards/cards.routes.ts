import { Router, Request, Response } from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';
import { sendSuccess, sendError } from '../../utils/response';
import { getCards } from './cards.service';

const router = Router();
router.use(authMiddleware);
router.use(roleMiddleware('ADMIN', 'SECRETARY'));

// POST /cards { ids?: string[] } -> card data (codes are created when missing)
router.post('/', async (req: Request, res: Response) => {
    try {
        const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((x: any) => typeof x === 'string') : undefined;
        sendSuccess(res, await getCards(ids));
    } catch (e: any) { sendError(res, e.message, 'Failed to load cards', 500); }
});

export default router;
