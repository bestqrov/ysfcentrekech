import { Router } from 'express';
import { getByGroup, getByStudent, mark, getHistory, getUnpaid, reminded } from './tuitions.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';
import { secretaryPermission } from '../../middlewares/permission.middleware';

const router = Router();

router.use(authMiddleware);
router.use(roleMiddleware('ADMIN', 'SECRETARY'));
router.use(secretaryPermission('mensualites'));

router.get('/history', getHistory);
router.get('/unpaid', getUnpaid);
router.post('/unpaid/:studentId/reminded', reminded);
router.get('/group/:groupId', getByGroup);
router.get('/student/:studentId', getByStudent);
router.post('/mark', mark);

export default router;
