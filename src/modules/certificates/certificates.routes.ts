import { Router, Response } from 'express';
import { authMiddleware, AuthRequest } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';
import { sendSuccess, sendError } from '../../utils/response';
import { issueCertificates, listCertificates, revokeCertificate } from './certificates.service';
import { addImage, listImages, removeImage } from './certificates.images';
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

router.get('/images', async (_req: AuthRequest, res: Response) => {
    try {
        sendSuccess(res, await listImages());
    } catch (e: any) { sendError(res, e.message, 'Impossible de charger les images', 500); }
});

router.post('/images', async (req: AuthRequest, res: Response) => {
    try {
        sendSuccess(res, await addImage(req.body), 'Image enregistrée', 201);
    } catch (e: any) { sendError(res, e.message, e.message, 400); }
});

router.delete('/images/:id', async (req: AuthRequest, res: Response) => {
    try {
        await removeImage(req.params.id);
        sendSuccess(res, null, 'Image supprimée');
    } catch (e: any) { sendError(res, e.message, e.message, 400); }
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
