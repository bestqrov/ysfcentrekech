import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { login, getMe, getCentreInfo } from './auth.controller';
import { applyCode, checkCode } from './codes.controller';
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

// The same account tried from many addresses. High enough that nobody can lock a
// colleague out from one connection (limit above).
const accountLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 50,
    skipSuccessfulRequests: true,
    standardHeaders: false,
    legacyHeaders: false,
    keyGenerator: (req) => `account:${String(req.body?.email ?? '').trim().toLowerCase().slice(0, 120)}`,
    message: { success: false, message: 'Too many attempts, please try again later.' },
});

router.post('/login', authLimiter, accountLimiter, login);
router.get('/me', authMiddleware, getMe);

// No public sign-up: accounts are created only by the centre's admin or the super admin.
router.get('/centre', authMiddleware, getCentreInfo);

// Activation / new password with a 24-character code
const codeLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: 'Trop de tentatives, réessayez dans 15 minutes.' },
});
router.post('/code/check', codeLimiter, checkCode);
router.post('/code/use', codeLimiter, applyCode);

export default router;
