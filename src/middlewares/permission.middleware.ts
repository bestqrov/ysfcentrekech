import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth.middleware';
import { sendError } from '../utils/response';
import { getSecretaryPermissions, SecretaryPermission } from '../utils/secretaryPermissions';

// Secretaries need at least one of `keys` (opened by the admin). Other roles pass through:
// their access is decided by roleMiddleware.
export const secretaryPermission = (...keys: SecretaryPermission[]) => {
    return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
        if (req.user?.role !== 'SECRETARY') return next();
        try {
            const granted = await getSecretaryPermissions(req.user.id);
            if (keys.some((k) => granted.includes(k))) return next();
            sendError(res, 'Permission denied', "Accès non autorisé : l'administrateur n'a pas ouvert cette section", 403);
        } catch (e: any) {
            sendError(res, e.message, 'Permission check failed', 500);
        }
    };
};
