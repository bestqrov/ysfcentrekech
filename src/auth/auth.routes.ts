import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { login, registerAdmin, getMe } from './auth.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

const router = Router();

// Limit brute-force attempts on credential-based endpoints
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10,
    // Only failed attempts count: the whole center (secretary, teachers) shares one IP
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many attempts, please try again later.' },
});

router.post('/login', authLimiter, login);
router.post('/register-admin', authLimiter, registerAdmin);
router.get('/me', authMiddleware, getMe);

export default router;
