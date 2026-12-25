import { Router } from 'express';
import { create, getAll, getById, update, remove, getRemoved, getAnalytics } from './students.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';
import { secretaryPermission } from '../../middlewares/permission.middleware';

const router = Router();

// All routes require authentication
router.use(authMiddleware);

// Both ADMIN and SECRETARY can access students
router.use(roleMiddleware('ADMIN', 'SECRETARY'));

router.get('/analytics', getAnalytics);
// Students are created by the soutien / formation inscription forms and the students page
router.post('/', secretaryPermission('soutien-inscriptions', 'formation-inscription', 'eleves'), create);
router.get('/', getAll);
router.get('/removed', roleMiddleware('ADMIN'), getRemoved);
router.get('/:id', getById);
router.put('/:id', secretaryPermission('eleves', 'soutien-inscriptions', 'formation-inscrits', 'recus'), update);
// A secretary only removes trainees (list of formation inscriptions); see the controller
router.delete('/:id', secretaryPermission('formation-inscrits'), remove);

export default router;
