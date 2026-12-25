import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt';
import { sendError } from '../utils/response';
import { rootPrisma } from '../config/database';
import { tenantStorage } from '../config/tenant';
import { centreAccess, getCentre } from '../modules/centres/centres.service';

export interface AuthRequest extends Request {
    user?: {
        id: string;
        email: string;
        role: string;
        name?: string;
        centreId?: string;
    };
}

// What the server knows about the account now (the token may be up to 7 days old).
// Short cache; forgetUser() empties it when an account is changed or deleted.
interface Account { centreId: string | null; role: string; passwordChangedAt: Date | null }
const accounts = new Map<string, { at: number; account: Account }>();
const accountOf = async (userId: string): Promise<Account | undefined> => {
    const hit = accounts.get(userId);
    if (hit && Date.now() - hit.at < 60_000) return hit.account;
    const account = await rootPrisma.user.findUnique({ where: { id: userId }, select: { centreId: true, role: true, passwordChangedAt: true } });
    if (!account) return undefined;
    accounts.set(userId, { at: Date.now(), account });
    return account;
};
export const forgetUser = (userId: string) => { accounts.delete(userId); };

export const authMiddleware = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    let decoded;
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            sendError(res, 'No token provided', 'Authentication required', 401);
            return;
        }
        decoded = verifyToken(authHeader.substring(7));
    } catch {
        sendError(res, 'Invalid token', 'Authentication failed', 401);
        return;
    }

    try {
        // Multi-centre: the request works for the user's centre only
        const account = await accountOf(decoded.id);
        if (!account) {
            sendError(res, 'Account not found', 'Authentication failed', 401);
            return;
        }
        // Password changed since this login: the device must log in again
        // (token times are in whole seconds)
        if (account.passwordChangedAt && (decoded.iat || 0) < Math.floor(account.passwordChangedAt.getTime() / 1000)) {
            sendError(res, 'Mot de passe modifié, reconnectez-vous', 'Authentication failed', 401);
            return;
        }
        const centreId = account.centreId;
        if (!centreId) {
            // Only possible for an account created outside the app before the
            // startup backfill ran — refuse rather than run unscoped.
            sendError(res, 'Compte sans centre, redémarrez le serveur', 'Authentication failed', 401);
            return;
        }
        // Ended trial / suspended centre: data stays readable, changes are refused
        const access = centreAccess(await getCentre(centreId));
        if (!access.ok && req.method !== 'GET') {
            sendError(res, access.reason, 'Subscription required', 402);
            return;
        }
        req.user = { ...decoded, role: account.role, centreId };
        tenantStorage.run({ centreId }, () => next());
    } catch (error: any) {
        next(error);
    }
};

// For endpoints that also work without login (e.g. the school profile shown on
// the login page): with a token the request is scoped to the user's centre,
// without one it runs unscoped.
export const optionalAuth = (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.headers.authorization?.startsWith('Bearer ')) { next(); return; }
    authMiddleware(req, res, next);
};
