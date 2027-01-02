import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';
import { sendSuccess, sendError } from '../../utils/response';
import { sendFile } from '../../utils/files';
import { secretaryPermission } from '../../middlewares/permission.middleware';
import { rootPrisma } from '../../config/database';
import { tenantStorage } from '../../config/tenant';
import { getPublicCertificate } from '../certificates/certificates.service';
import { ensureStudentToken, ensureTeacherToken, getStudentProfile, getTeacherProfile, ensureFamilyToken, getFamilyProfile, getStudentMaterialFile } from './profiles.service';

// ---- Admin / secretary: get (or regenerate) a profile link token ----
export const profileLinksRouter = Router();
profileLinksRouter.use(authMiddleware);
profileLinksRouter.use(roleMiddleware('ADMIN', 'SECRETARY'));
// Sections with the « lien parents » button
const forStudents = secretaryPermission('eleves', 'soutien-inscriptions', 'communication-inscriptions');

profileLinksRouter.post('/student/:id', forStudents, async (req: Request, res: Response) => {
    try {
        sendSuccess(res, { token: await ensureStudentToken(req.params.id, !!req.body?.regenerate) });
    } catch (e: any) { sendError(res, e.message, 'Failed to create profile link', 400); }
});

profileLinksRouter.post('/teacher/:id', roleMiddleware('ADMIN'), async (req: Request, res: Response) => {
    try {
        sendSuccess(res, { token: await ensureTeacherToken(req.params.id, !!req.body?.regenerate) });
    } catch (e: any) { sendError(res, e.message, 'Failed to create profile link', 400); }
});

profileLinksRouter.post('/family/:studentId', forStudents, async (req: Request, res: Response) => {
    try {
        sendSuccess(res, await ensureFamilyToken(req.params.studentId, !!req.body?.regenerate));
    } catch (e: any) { sendError(res, e.message, 'Failed to create family link', 400); }
});

// ---- Public (no login): profile pages opened from the shared link ----
export const publicProfilesRouter = Router();
publicProfilesRouter.use(rateLimit({ windowMs: 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false }));

// Multi-centre: the link token tells which centre the page belongs to; the
// rest of the request (settings, groups, payments…) is limited to that centre.
publicProfilesRouter.param('token', async (req: Request, res: Response, next, token: string) => {
    try {
        const kind = req.path.split('/')[1];
        const t = String(token);
        const owner = kind === 'student' ? await rootPrisma.student.findFirst({ where: { profileToken: t }, select: { centreId: true } })
            : kind === 'teacher' ? await rootPrisma.teacher.findFirst({ where: { profileToken: t }, select: { centreId: true } })
            : kind === 'family' ? await rootPrisma.student.findFirst({ where: { familyToken: t }, select: { centreId: true } })
            : kind === 'certificate' ? await rootPrisma.certificate.findFirst({ where: { token: t }, select: { centreId: true } })
            : null;
        if (!owner?.centreId) { sendError(res, 'Profil introuvable', 'Not found', 404); return; }
        tenantStorage.run({ centreId: owner.centreId }, () => next());
    } catch (e: any) { sendError(res, e.message, 'Failed to load profile', 500); }
});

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

// Opened by the QR code of a certificate: is it genuine, and still valid?
publicProfilesRouter.get('/certificate/:token', async (req: Request, res: Response) => {
    try {
        const certificate = await getPublicCertificate(req.params.token);
        if (!certificate) { sendError(res, 'Attestation introuvable', 'Not found', 404); return; }
        sendSuccess(res, certificate);
    } catch (e: any) { sendError(res, e.message, 'Failed to load certificate', 500); }
});

publicProfilesRouter.get('/student/:token/material/:id', async (req: Request, res: Response) => {
    try {
        const f = await getStudentMaterialFile(req.params.token, req.params.id);
        if (!f) { sendError(res, 'Fichier introuvable', 'Not found', 404); return; }
        sendFile(res, f);
    } catch (e: any) { sendError(res, e.message, 'Failed', 500); }
});
