import { Request, Response } from 'express';
import {
    getGroupTuitionStatus,
    getStudentTuitionGrid,
    markTuitionPayment,
    getTuitionHistory,
} from './tuitions.service';
import { listUnpaid, markReminded } from './unpaid.service';
import { sendSuccess, sendError } from '../../utils/response';

export const getByGroup = async (req: Request, res: Response): Promise<void> => {
    try {
        const { groupId } = req.params;
        const { month } = req.query;
        if (!month || typeof month !== 'string') {
            sendError(res, 'month query param (YYYY-MM) is required', 'Validation error', 400);
            return;
        }
        const rows = await getGroupTuitionStatus(groupId, month);
        sendSuccess(res, rows, 'Group tuition status retrieved successfully');
    } catch (error: any) {
        const status = error.message?.toLowerCase().includes('not found') ? 404 : 400;
        sendError(res, error.message, 'Failed to retrieve group tuition status', status);
    }
};

export const getByStudent = async (req: Request, res: Response): Promise<void> => {
    try {
        const { studentId } = req.params;
        const { academicYear } = req.query;
        const rows = await getStudentTuitionGrid(studentId, academicYear as string | undefined);
        sendSuccess(res, rows, 'Student tuition grid retrieved successfully');
    } catch (error: any) {
        const status = error.message?.toLowerCase().includes('not found') ? 404 : 400;
        sendError(res, error.message, 'Failed to retrieve student tuition grid', status);
    }
};

export const getHistory = async (req: Request, res: Response): Promise<void> => {
    try {
        const { month, groupId } = req.query;
        const entries = await getTuitionHistory({
            month: typeof month === 'string' && month ? month : undefined,
            groupId: typeof groupId === 'string' && groupId ? groupId : undefined,
        });
        sendSuccess(res, entries, 'Tuition payment history retrieved successfully');
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve tuition payment history', 400);
    }
};

export const mark = async (req: Request, res: Response): Promise<void> => {
    try {
        const { studentId, subjectKey, subjectLabel, groupId, month, amountPaid, method, note, receiptOf } = req.body;

        if (!studentId || !subjectKey || !subjectLabel || !month || amountPaid === undefined || !method) {
            sendError(
                res,
                'studentId, subjectKey, subjectLabel, month, amountPaid and method are required',
                'Validation error',
                400
            );
            return;
        }

        const parsedAmount = Number(amountPaid);
        if (!Number.isFinite(parsedAmount) || parsedAmount < 0 || parsedAmount > 10_000_000) {
            sendError(res, 'Montant invalide', 'Validation error', 400);
            return;
        }

        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(month))) {
            sendError(res, 'Mois invalide', 'Validation error', 400);
            return;
        }

        const record = await markTuitionPayment({
            studentId,
            subjectKey,
            subjectLabel,
            groupId,
            month,
            amountPaid: parsedAmount,
            method,
            note,
            receiptOf: receiptOf ? String(receiptOf) : undefined,
        });
        sendSuccess(res, record, 'Tuition payment recorded successfully', 201);
    } catch (error: any) {
        const status = error.message?.toLowerCase().includes('not found') ? 404 : 400;
        sendError(res, error.message, 'Failed to record tuition payment', status);
    }
};

// GET /tuitions/unpaid -> students owing tuition up to this month
export const getUnpaid = async (_req: Request, res: Response): Promise<void> => {
    try {
        sendSuccess(res, await listUnpaid());
    } catch (error: any) {
        sendError(res, error.message, 'Failed to load unpaid tuition', 500);
    }
};

// POST /tuitions/unpaid/:studentId/reminded -> remember when the reminder was opened
export const reminded = async (req: Request, res: Response): Promise<void> => {
    try {
        sendSuccess(res, await markReminded(req.params.studentId));
    } catch (error: any) {
        sendError(res, error.message, 'Failed to save the reminder', 400);
    }
};
