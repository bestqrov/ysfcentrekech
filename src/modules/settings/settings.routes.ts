import { Router } from 'express';
import { get, getPublic, update } from './settings.controller';
import { authMiddleware, optionalAuth } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';

import { exportCentre } from './export';

const router = Router();

// Public school profile: name, logo, contact info (needed on the login page and receipts)
router.get('/public', optionalAuth, getPublic); // logged in: own centre's profile

// Full settings: admin only
router.use(authMiddleware);
router.use(roleMiddleware('ADMIN'));

router.get('/export', exportCentre);
router.get('/', get);
router.put('/', update);

export default router;
