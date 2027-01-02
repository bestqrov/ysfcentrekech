import { Router } from 'express';
import { create, match, enroll, getAll, getById, update, remove, getRemoved, getAnalytics } from './students.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';
import { secretaryPermission } from '../../middlewares/permission.middleware';
import { Response } from 'express';
import { AuthRequest } from '../../middlewares/auth.middleware';
import { sendSuccess, sendError } from '../../utils/response';
import { analyseRows, importRows, MAX_ROWS } from './import.service';

const router = Router();

// All routes require authentication
router.use(authMiddleware);

// Both ADMIN and SECRETARY can access students
router.use(roleMiddleware('ADMIN', 'SECRETARY'));

router.get('/analytics', roleMiddleware('ADMIN'), getAnalytics);
// Students are created by the soutien / formation inscription forms and the students page
router.post('/', secretaryPermission('soutien-inscriptions', 'communication-inscriptions', 'formation-inscription', 'eleves'), create);

// POST /students/import { rows, dryRun } — bulk import from Excel (rows parsed in the browser)
router.post('/import', roleMiddleware('ADMIN'), async (req: AuthRequest, res: Response) => {
    try {
        const rows = Array.isArray(req.body?.rows) ? req.body.rows : null;
        if (!rows || !rows.length) { sendError(res, 'Aucune ligne à importer', 'Validation error', 400); return; }
        if (rows.length > MAX_ROWS) { sendError(res, `Maximum ${MAX_ROWS} lignes par fichier`, 'Validation error', 400); return; }
        const report = req.body?.dryRun ? await analyseRows(rows) : await importRows(rows);
        sendSuccess(res, {
            report,
            counts: {
                total: report.length,
                ok: report.filter(r => r.status === 'ok').length,
                duplicate: report.filter(r => r.status === 'duplicate').length,
                error: report.filter(r => r.status === 'error').length,
                imported: report.filter(r => r.studentId).length,
            },
        });
    } catch (e: any) { sendError(res, e?.isLimit ? e.message : e.message, 'Import failed', e?.isLimit ? 400 : 500); }
});
// Same person already registered? Asked while the form is filled
router.get('/match', secretaryPermission('soutien-inscriptions', 'communication-inscriptions', 'formation-inscription', 'eleves'), match);
// New subjects in an existing dossier
router.post('/:id/enroll', (req, res, next) => secretaryPermission(req.body?.department === 'COMMUNICATION' ? 'communication-inscriptions' : 'soutien-inscriptions')(req, res, next), enroll);
router.get('/', secretaryPermission('eleves', 'mensualites', 'recus'), getAll);
router.get('/removed', roleMiddleware('ADMIN'), getRemoved);
router.get('/:id', secretaryPermission('eleves', 'mensualites', 'formation-inscrits', 'recus'), getById);
router.put('/:id', secretaryPermission('eleves', 'soutien-inscriptions', 'communication-inscriptions', 'formation-inscrits', 'recus'), update);
// A secretary only removes trainees (list of formation inscriptions); see the controller
router.delete('/:id', secretaryPermission('formation-inscrits'), remove);

export default router;
