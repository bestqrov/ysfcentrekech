import { Request, Response } from 'express';
import prisma from '../../config/database';
import { applySheetChanges } from './sheet';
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

// PUT /attendance/group/:groupId { month, changes } -> apply the cells changed on the page
export const saveGroupSheet = async (req: Request, res: Response): Promise<void> => {
    try {
        const { month, changes } = req.body || {};
        if (!MONTH_RE.test(String(month || '')) || !Array.isArray(changes)) {
            // Also what a page opened before this version sends: it must be reloaded
            sendError(res, 'month (YYYY-MM) and changes are required', 'Rechargez la page puis réessayez', 400);
            return;
        }
        const groupId = req.params.groupId;
        if (!(await prisma.group.findUnique({ where: { id: groupId }, select: { id: true } }))) {
            sendError(res, 'Groupe introuvable', 'Not found', 404);
            return;
        }
        await applySheetChanges(groupId, month, changes);
        const sheet = await prisma.groupAttendance.findUnique({ where: { groupId_month: { groupId, month } } });
        sendSuccess(res, sheet?.records || {}, 'Attendance saved');
    } catch (error: any) {
        sendError(res, error.message, 'Failed to save attendance', 400);
    }
};
