import { Router } from 'express';
import { create, getAll, getById, getAnalytics, getToday, getReceipts, restore } from './payments.controller';
import { salaryCalculation, createSalary, generateSalaries, listSalaries, paySalary, deleteSalary } from './salary-payments.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { secretaryPermission } from '../../middlewares/permission.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';

const router = Router();

router.use(authMiddleware);

// Recording a student payment (e.g. from a reçu) is also part of the
// secretary's workflow, mirroring inscription creation which already
// implicitly creates a payment.
router.post('/', roleMiddleware('ADMIN', 'SECRETARY'), secretaryPermission('eleves', 'recus', 'mensualites'), create);

// Today's payments, to print their receipt again from the secretary dashboard
router.get('/today', roleMiddleware('ADMIN', 'SECRETARY'), secretaryPermission('recus', 'mensualites'), getToday);

router.get('/receipts', roleMiddleware('ADMIN', 'SECRETARY'), secretaryPermission('recus', 'formation-inscrits'), getReceipts);
router.post('/:id/restore', roleMiddleware('ADMIN', 'SECRETARY'), secretaryPermission('recus', 'formation-inscrits'), restore);

// Everything else (salary management, listing/analytics) stays ADMIN-only
router.use(roleMiddleware('ADMIN'));

router.post('/salary/generate', generateSalaries); // Batch-generate monthly salary records
router.get('/salary', listSalaries);
router.get('/salary/calculation', salaryCalculation);
router.patch('/salary/:id/pay', paySalary);
router.delete('/salary/:id', deleteSalary);
router.post('/salary', createSalary); // New endpoint for salary payments
router.get('/', getAll);
router.get('/analytics', getAnalytics);
router.get('/:id', getById);

export default router;
