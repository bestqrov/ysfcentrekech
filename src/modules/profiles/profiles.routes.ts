import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';
import { sendSuccess, sendError } from '../../utils/response';
import { ensureStudentToken, ensureTeacherToken, getStudentProfile, getTeacherProfile } from './profiles.service';

// ---- Admin / secretary: get (or regenerate) a profile link token ----
export const profileLinksRouter = Router();
profileLinksRouter.use(authMiddleware);
profileLinksRouter.use(roleMiddleware('ADMIN', 'SECRETARY'));

profileLinksRouter.post('/student/:id', async (req: Request, res: Response) => {
    try {
        sendSuccess(res, { token: await ensureStudentToken(req.params.id, !!req.body?.regenerate) });
    } catch (e: any) { sendError(res, e.message, 'Failed to create profile link', 400); }
});

profileLinksRouter.post('/teacher/:id', async (req: Request, res: Response) => {
    try {
        sendSuccess(res, { token: await ensureTeacherToken(req.params.id, !!req.body?.regenerate) });
    } catch (e: any) { sendError(res, e.message, 'Failed to create profile link', 400); }
});

// ---- Public (no login): profile pages opened from the shared link ----
export const publicProfilesRouter = Router();
publicProfilesRouter.use(rateLimit({ windowMs: 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false }));

publicProfilesRouter.get('/student/:token', async (req: Request, res: Response) => {
    try {
        const profile = await getStudentProfile(req.params.token);
        if (!profile) { sendError(res, 'Profil introuvable', 'Not found', 404); return; }
        sendSuccess(res, profile);
    } catch (e: any) { sendError(res, e.message, 'Failed to load profile', 500); }
});

publicProfilesRouter.get('/teacher/:token', async (req: Request, res: Response) => {
    try {
        const profile = await getTeacherProfile(req.params.token);
        if (!profile) { sendError(res, 'Profil introuvable', 'Not found', 404); return; }
        sendSuccess(res, profile);
    } catch (e: any) { sendError(res, e.message, 'Failed to load profile', 500); }
});
