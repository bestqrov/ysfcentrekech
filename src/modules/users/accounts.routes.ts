import { Response, Router } from 'express';
import prisma, { rootPrisma } from '../../config/database';
import { authMiddleware, AuthRequest, forgetUser } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';
import { createCode, publicUrl } from '../../auth/codes.service';
import { mailReady } from '../../utils/mailer';
import { sendError, sendSuccess } from '../../utils/response';

// Lost e-mail or password: the super admin sends a link or corrects the address.
// Closed to every other role.
const router = Router();
router.use(authMiddleware, roleMiddleware('SUPER_ADMIN'));

class AccountError extends Error {}
const handle = (fn: (req: AuthRequest) => Promise<any>) => async (req: AuthRequest, res: Response) => {
    try { sendSuccess(res, await fn(req)); } catch (e: any) {
        if (e instanceof AccountError) { sendError(res, e.message, 'Refused', 400); return; }
        console.error('Account error:', e);
        sendError(res, 'Opération impossible, réessayez', 'Failed', 500);
    }
};
// The super admin's own page address: right domain even if FRONTEND_URL is not set
const base = (req: AuthRequest) => {
    const origin = req.header('Origin');
    return origin && /^https?:\/\/[^/\s]+$/.test(origin) ? origin : publicUrl();
};
const findAccount = async (id: string) => {
    const user = /^[a-f0-9]{24}$/.test(id) ? await prisma.user.findFirst({ where: { id, role: { not: 'SUPER_ADMIN' } } }) : null;
    if (!user) throw new AccountError('Compte introuvable');
    return user;
};

router.get('/', handle(async () => {
    const accounts = await prisma.user.findMany({
        where: { role: { not: 'SUPER_ADMIN' } },
        select: { id: true, name: true, email: true, role: true, emailVerifiedAt: true },
        orderBy: { name: 'asc' },
    });
    const order = ['ADMIN', 'SECRETARY', 'TEACHER'];
    return { mailReady: mailReady(), accounts: accounts.sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role)) };
}));

// Link to choose a new password
router.post('/:id/link', handle(async req => {
    const user = await findAccount(req.params.id);
    return { email: user.email, phone: user.whatsapp || user.gsm || null, ...await createCode(user, req.body?.byEmail === true, base(req)) };
}));

router.put('/:id/email', handle(async req => {
    const user = await findAccount(req.params.id);
    const email = String(req.body?.email ?? '').trim().toLowerCase().slice(0, 120);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AccountError('E-mail invalide');
    if (email === user.email) return;
    if (await rootPrisma.user.findUnique({ where: { email } })) throw new AccountError('Cet e-mail est déjà utilisé');
    // Links sent to the old address stop working
    await rootPrisma.accountCode.deleteMany({ where: { userId: user.id } });
    await prisma.user.update({ where: { id: user.id }, data: { email, emailVerifiedAt: null } });
    forgetUser(user.id);
}));

export default router;
