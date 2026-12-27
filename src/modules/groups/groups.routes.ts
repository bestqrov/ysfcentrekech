import { Router } from 'express';
import * as groupsController from './groups.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { secretaryPermission } from '../../middlewares/permission.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';

const router = Router();

// All routes require authentication
router.use(authMiddleware);

// Both ADMIN and SECRETARY can access groups
router.use(roleMiddleware('ADMIN', 'SECRETARY'));

const adminOnly = roleMiddleware('ADMIN');
router.post('/', adminOnly, groupsController.createGroup);
router.get('/', groupsController.getAllGroups);
router.get('/:id', groupsController.getGroupById);
// A secretary only puts students in / out of a group (see the controller)
router.put('/:id', secretaryPermission('eleves', 'soutien-inscriptions', 'communication-inscriptions', 'formation-inscrits', 'formation-inscription'), groupsController.updateGroup);
router.delete('/:id', adminOnly, groupsController.deleteGroup);

export default router;
