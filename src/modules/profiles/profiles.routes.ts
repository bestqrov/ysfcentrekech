import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';
import { sendSuccess, sendError } from '../../utils/response';
import { ensureStudentToken, ensureTeacherToken, getStudentProfile, getTeacherProfile, ensureFamilyToken, getFamilyProfile, getStudentMaterialFile } from './profiles.service';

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

profileLinksRouter.post('/family/:studentId', async (req: Request, res: Response) => {
    try {
        sendSuccess(res, await ensureFamilyToken(req.params.studentId, !!req.body?.regenerate));
    } catch (e: any) { sendError(res, e.message, 'Failed to create family link', 400); }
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

publicProfilesRouter.get('/family/:token', async (req: Request, res: Response) => {
    try {
        const profile = await getFamilyProfile(req.params.token);
        if (!profile) { sendError(res, 'Profil introuvable', 'Not found', 404); return; }
        sendSuccess(res, profile);
    } catch (e: any) { sendError(res, e.message, 'Failed to load profile', 500); }
});

publicProfilesRouter.get('/student/:token/material/:id', async (req: Request, res: Response) => {
    try {
        const f = await getStudentMaterialFile(req.params.token, req.params.id);
        if (!f) { sendError(res, 'Fichier introuvable', 'Not found', 404); return; }
        res.setHeader('Content-Type', f.mimeType);
        res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(f.fileName)}"`);
        res.send(f.buffer);
    } catch (e: any) { sendError(res, e.message, 'Failed', 500); }
});
