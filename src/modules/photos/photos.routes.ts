import { Router, Request, Response } from 'express';
import { rootPrisma } from '../../config/database';
import { decodeDataUrl, verifyPhotoSignature } from '../../utils/photos';

// GET /api/photos/p/:id/:version?k=<signature>   (student or teacher)
// (/student/... is the older link shape, kept so cached pages keep working)
// The signed link is the permission (an <img> cannot send the login token);
// links are only handed out in responses to people allowed to see the person.
const router = Router();

const serve = async (req: Request, res: Response) => {
    const { id, version } = req.params;
    const sig = String(req.query.k || '');
    if (!/^[a-f0-9]{24}$/.test(id) || !verifyPhotoSignature(id, version, sig)) { res.status(404).end(); return; }
    try {
        const st = await rootPrisma.student.findUnique({ where: { id }, select: { photo: true, photoVersion: true } })
            || await rootPrisma.teacher.findUnique({ where: { id }, select: { photo: true, photoVersion: true } });
        const img = st?.photo && /^data:image\/(png|jpe?g|webp|gif);/.test(st.photo) ? decodeDataUrl(st.photo) : null;
        if (!img) { res.status(404).end(); return; }
        res.setHeader('Content-Type', img.mimeType);
        // The version is in the URL: the same URL always means the same picture
        res.setHeader('Cache-Control', st!.photoVersion === version ? 'private, max-age=31536000, immutable' : 'private, max-age=300');
        res.send(img.buffer);
    } catch {
        res.status(500).end();
    }
};
router.get('/p/:id/:version', serve);
router.get('/student/:id/:version', serve);

export default router;
