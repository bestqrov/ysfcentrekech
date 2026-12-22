import { Router } from 'express';
import { create, getAll, getById, getAnalytics } from './payments.controller';
import { createSalary, generateSalaries, listSalaries, paySalary, deleteSalary } from './salary-payments.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';

const router = Router();

router.use(authMiddleware);

// Recording a student payment (e.g. from a reçu) is also part of the
// secretary's workflow, mirroring inscription creation which already
// implicitly creates a payment.
router.post('/', roleMiddleware('ADMIN', 'SECRETARY'), create);

// Everything else (salary management, listing/analytics) stays ADMIN-only
router.use(roleMiddleware('ADMIN'));

router.post('/salary/generate', generateSalaries); // Batch-generate monthly salary records
router.get('/salary', listSalaries);
router.patch('/salary/:id/pay', paySalary);
router.delete('/salary/:id', deleteSalary);
router.post('/salary', createSalary); // New endpoint for salary payments
router.get('/', getAll);
router.get('/analytics', getAnalytics);
router.get('/:id', getById);

export default router;
