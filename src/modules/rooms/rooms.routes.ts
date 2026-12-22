import { Router } from 'express';
import { getAll, create, update, remove } from './rooms.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';

const router = Router();

router.use(authMiddleware);

// Admin and secretary can read rooms (group forms, attendance sheets)
router.get('/', roleMiddleware('ADMIN', 'SECRETARY'), getAll);

// Only admin manages rooms
router.post('/', roleMiddleware('ADMIN'), create);
router.put('/:id', roleMiddleware('ADMIN'), update);
router.delete('/:id', roleMiddleware('ADMIN'), remove);

export default router;
