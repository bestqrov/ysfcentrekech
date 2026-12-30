import { NextFunction, Request, Response } from 'express';
import { sendError } from '../../utils/response';

// While a backup is being restored the app answers "come back in a moment":
// anything written then would be lost.
let closed = false;
let writing = 0;

export const closeApp = async () => {
    closed = true;
    for (let i = 0; writing > 0 && i < 100; i++) await new Promise(r => setTimeout(r, 100)); // let the running ones finish
};
export const openApp = () => { closed = false; };

const PAGES = /^\/(_next|assets|guide|favicon|manifest)/;
export const maintenanceLock = (req: Request, res: Response, next: NextFunction) => {
    if (/^\/api\/backups(\/|$)/.test(req.path)) { next(); return; }
    const isApi = req.path.startsWith('/api/') || req.method !== 'GET' || !!req.headers.authorization;
    if (closed && isApi && !PAGES.test(req.path)) {
        res.setHeader('Retry-After', '60');
        sendError(res, 'Restauration des données en cours, réessayez dans quelques minutes', 'Maintenance', 503);
        return;
    }
    if (isApi) { writing++; res.once('close', () => { writing--; }); }
    next();
};
