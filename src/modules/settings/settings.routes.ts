import { Router } from 'express';
import { get, getPublic, update } from './settings.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';

const router = Router();

// Public school profile: name, logo, contact info (needed on the login page and receipts)
router.get('/public', getPublic);

// Full settings: admin only
router.use(authMiddleware);
router.use(roleMiddleware('ADMIN'));

router.get('/', get);
router.put('/', update);

export default router;
