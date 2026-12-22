import { Router } from 'express';
import * as teachersController from './teachers.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';

const router = Router();

// All routes require authentication
router.use(authMiddleware);

// Both ADMIN and SECRETARY can access teachers
router.use(roleMiddleware('ADMIN', 'SECRETARY'));

router.post('/', teachersController.createTeacher);
router.get('/', teachersController.getAllTeachers);
router.put('/:id', teachersController.updateTeacher);
router.delete('/:id', teachersController.deleteTeacher);

export default router;
