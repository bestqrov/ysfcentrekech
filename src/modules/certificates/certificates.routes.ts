import { Router, Response } from 'express';
import { authMiddleware, AuthRequest } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';
import { sendSuccess, sendError } from '../../utils/response';
import { issueCertificates, listCertificates, revokeCertificate } from './certificates.service';
import { getCertificateTexts, saveCertificateTexts } from './certificates.texts';

// Training certificates: issued by the administration only
const router = Router();
router.use(authMiddleware);
router.use(roleMiddleware('ADMIN'));

router.get('/', async (_req: AuthRequest, res: Response) => {
    try {
        sendSuccess(res, await listCertificates());
    } catch (e: any) { sendError(res, e.message, 'Impossible de charger les attestations', 500); }
});

router.get('/texts', async (_req: AuthRequest, res: Response) => {
    try {
        sendSuccess(res, await getCertificateTexts());
    } catch (e: any) { sendError(res, e.message, 'Impossible de charger les textes', 500); }
});

router.put('/texts', async (req: AuthRequest, res: Response) => {
    try {
        sendSuccess(res, await saveCertificateTexts(req.body), 'Textes enregistrés');
    } catch (e: any) { sendError(res, e.message, e.message, 400); }
});

router.post('/', async (req: AuthRequest, res: Response) => {
    try {
        sendSuccess(res, await issueCertificates(req.body, req.user?.name), 'Attestations créées', 201);
    } catch (e: any) { sendError(res, e.message, e.message, 400); }
});

router.post('/:id/revoke', async (req: AuthRequest, res: Response) => {
    try {
        sendSuccess(res, await revokeCertificate(req.params.id));
    } catch (e: any) { sendError(res, e.message, e.message, 400); }
});

export default router;
