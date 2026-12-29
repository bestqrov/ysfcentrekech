import { Request, Response } from 'express';
import { sendError, sendSuccess } from '../utils/response';
import { CodeError, consumeCode, describeCode } from './codes.service';

const fail = (res: Response, e: any) => {
    if (e instanceof CodeError) { sendError(res, e.message, 'Invalid code', 400); return; }
    console.error('Account code error:', e);
    sendError(res, 'Opération impossible, réessayez', 'Failed', 500);
};

// POST /auth/code/check { code } -> who the code is for
export const checkCode = async (req: Request, res: Response): Promise<void> => {
    try { sendSuccess(res, await describeCode(req.body?.code)); } catch (e) { fail(res, e); }
};

// POST /auth/code/use { code, password }
export const applyCode = async (req: Request, res: Response): Promise<void> => {
    try { sendSuccess(res, await consumeCode(req.body?.code, req.body?.password)); } catch (e) { fail(res, e); }
};
