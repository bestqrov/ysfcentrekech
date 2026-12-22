import { Request, Response } from 'express';
import prisma from '../../config/database';
import { sendSuccess, sendError } from '../../utils/response';

const MONTH_RE = /^\d{4}-\d{2}$/;

// GET /attendance/group/:groupId?month=YYYY-MM -> the saved sheet (or null)
export const getGroupSheet = async (req: Request, res: Response): Promise<void> => {
    try {
        const month = String(req.query.month || '');
        if (!MONTH_RE.test(month)) { sendError(res, 'month (YYYY-MM) is required', 'Validation error', 400); return; }
        const sheet = await prisma.groupAttendance.findUnique({
            where: { groupId_month: { groupId: req.params.groupId, month } },
        });
        sendSuccess(res, sheet ? sheet.records : null);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to load attendance', 500);
    }
};

// PUT /attendance/group/:groupId { month, records } -> upsert the monthly sheet
export const saveGroupSheet = async (req: Request, res: Response): Promise<void> => {
    try {
        const { month, records } = req.body || {};
        if (!MONTH_RE.test(String(month || '')) || typeof records !== 'object' || records === null) {
            sendError(res, 'month (YYYY-MM) and records are required', 'Validation error', 400);
            return;
        }
        const groupId = req.params.groupId;
        const sheet = await prisma.groupAttendance.upsert({
            where: { groupId_month: { groupId, month } },
            create: { groupId, month, records },
            update: { records },
        });
        sendSuccess(res, sheet.records, 'Attendance saved');
    } catch (error: any) {
        sendError(res, error.message, 'Failed to save attendance', 400);
    }
};
