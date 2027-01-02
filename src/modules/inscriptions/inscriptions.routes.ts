import { Router } from 'express';
import { create, getAll, getById, update, pay, remove, getMoney, getAnalytics } from './inscriptions.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';
import { secretaryPermission } from '../../middlewares/permission.middleware';

const router = Router();

// All routes require authentication
router.use(authMiddleware);

// Both ADMIN and SECRETARY can access inscriptions (Secretary's only module)
router.use(roleMiddleware('ADMIN', 'SECRETARY'));

router.get('/analytics', getAnalytics);
// A secretary needs the section matching the inscription type
const soutienOnly = secretaryPermission('soutien-inscriptions');
const formationOnly = secretaryPermission('formation-inscription');
const communicationOnly = secretaryPermission('communication-inscriptions');
router.post('/', (req, res, next) => (req.body?.type === 'FORMATION' ? formationOnly : req.body?.type === 'COMMUNICATION' ? communicationOnly : soutienOnly)(req, res, next), create);
router.get('/', secretaryPermission('recus', 'formation-inscrits'), getAll);
router.get('/:id', secretaryPermission('recus', 'formation-inscrits', 'mensualites', 'formation-inscription'), getById);
const manage = secretaryPermission('recus', 'formation-inscrits');
router.get('/:id/money', manage, getMoney);
router.post('/:id/pay', secretaryPermission('mensualites', 'formation-inscrits', 'formation-inscription'), pay);
router.put('/:id', manage, update);
router.delete('/:id', manage, remove);

export default router;
