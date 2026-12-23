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

// userId -> centreId (a user never changes centre; short cache so a deleted
// account stops working quickly)
const userCentre = new Map<string, { at: number; centreId: string | null }>();
const centreOfUser = async (userId: string): Promise<string | null | undefined> => {
    const hit = userCentre.get(userId);
    if (hit && Date.now() - hit.at < 60_000) return hit.centreId;
    const user = await rootPrisma.user.findUnique({ where: { id: userId }, select: { centreId: true } });
    if (!user) return undefined;
    userCentre.set(userId, { at: Date.now(), centreId: user.centreId });
    return user.centreId;
};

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
        const centreId = await centreOfUser(decoded.id);
        if (centreId === undefined) {
            sendError(res, 'Account not found', 'Authentication failed', 401);
            return;
        }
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
        req.user = { ...decoded, centreId };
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
