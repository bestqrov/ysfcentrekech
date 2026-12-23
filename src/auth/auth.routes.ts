import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { login, registerAdmin, getMe, signup, getCentreInfo } from './auth.controller';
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

// Centre sign-up: every attempt counts (5 per hour per IP) to stop mass sign-ups
const signupLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Trop de tentatives, réessayez plus tard.' },
});
router.post('/signup', signupLimiter, signup);
router.get('/centre', authMiddleware, getCentreInfo);

export default router;
