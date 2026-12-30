import { createHmac, timingSafeEqual } from 'crypto';
import { Response, Router } from 'express';
import { env } from '../../config/env';
import { authMiddleware, AuthRequest } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';
import { sendError, sendSuccess } from '../../utils/response';
import { BackupError, backupNow, download, existing, importBackup, overview, restore, status } from './backups.service';

// Backups of the whole database. Super admin only.
const router = Router();

const handle = (fn: (req: AuthRequest) => Promise<any>) => async (req: AuthRequest, res: Response) => {
    try { sendSuccess(res, await fn(req)); } catch (e: any) {
        if (e instanceof BackupError) { sendError(res, e.message, 'Refused', 400); return; }
        console.error('Backup error:', e);
        sendError(res, 'Opération impossible, réessayez', 'Failed', 500);
    }
};

// A big file is downloaded by the browser itself, which cannot send the login
// token: the page asks for a link that works for one minute.
const sign = (id: string, until: number) => createHmac('sha256', env.JWT_SECRET).update(`backup:${id}:${until}`).digest('base64url');
router.get('/:id/file', async (req, res) => {
    const until = Number(req.query.until), given = Buffer.from(String(req.query.k || '')), expected = Buffer.from(sign(req.params.id, until));
    if (!(until > Date.now()) || given.length !== expected.length || !timingSafeEqual(given, expected)) { res.status(403).send('Lien expiré'); return; }
    try {
        const { stream, size, name } = await download(req.params.id);
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Length', size);
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
        stream.on('error', () => res.destroy()).pipe(res);
    } catch { res.status(404).send('Sauvegarde introuvable'); }
});

router.use(authMiddleware, roleMiddleware('SUPER_ADMIN'));
router.get('/', handle(overview));
router.get('/status', handle(async () => status()));
router.post('/', handle(() => backupNow('manual')));
router.post('/import', handle(req => importBackup(req)));
router.post('/:id/link', handle(async req => {
    await existing(req.params.id);
    const until = Date.now() + 60_000;
    return { url: `/backups/${req.params.id}/file?until=${until}&k=${sign(req.params.id, until)}` };
}));
// Runs on its own (may take minutes): the page follows it with /status
router.post('/:id/restore', handle(async req => {
    if (req.body?.confirm !== 'RESTAURER') throw new BackupError('Écrivez RESTAURER pour confirmer');
    if (status().job) throw new BackupError('Une opération est déjà en cours, attendez la fin');
    await existing(req.params.id);
    console.warn(`Restore of ${req.params.id} asked by ${req.user?.id}`);
    restore(req.params.id).catch(() => { /* kept in status() */ });
}));

export default router;
