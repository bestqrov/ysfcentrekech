import { Request, Response, NextFunction } from 'express';
import { sendError } from '../utils/response';

export const errorMiddleware = (
    err: any,
    req: Request,
    res: Response,
    next: NextFunction
): void => {
    console.error('Error:', err);

    const statusCode = err.statusCode || err.status || 500;
    const message = statusCode === 413 ? 'Fichier ou données trop volumineux'
        : statusCode >= 400 && statusCode < 500 ? 'Requête invalide'
        : 'Erreur interne, réessayez';

    sendError(res, message, message, statusCode);
};
