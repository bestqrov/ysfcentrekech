import { Router } from 'express';
import { getByGroup, getByStudent, mark, getHistory } from './tuitions.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';

const router = Router();

router.use(authMiddleware);
router.use(roleMiddleware('ADMIN', 'SECRETARY'));

router.get('/history', getHistory);
router.get('/group/:groupId', getByGroup);
router.get('/student/:studentId', getByStudent);
router.post('/mark', mark);

export default router;
