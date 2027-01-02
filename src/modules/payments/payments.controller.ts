import { amountOf, dateOf } from '../../utils/validate';
import { Request, Response } from 'express';
import {
    createPayment,
    getAllPayments,
    getTodayPayments,
    getPaymentById,
    getPaymentAnalytics,
} from './payments.service';
import { getPaymentReceipts, restoreTraining } from './receipts.service';
import { AuthRequest } from '../../middlewares/auth.middleware';
import { sendSuccess, sendError } from '../../utils/response';

export const create = async (req: Request, res: Response): Promise<void> => {
    try {
        const { studentId, amount, method, note, date, inscriptionId } = req.body;

        // Validate required fields
        if (!studentId || amount === undefined || !method) {
            sendError(
                res,
                'StudentId, amount, and method are required',
                'Validation error',
                400
            );
            return;
        }

        const paymentData: any = { studentId, amount: amountOf(amount, { zero: false }), method };
        if (inscriptionId) paymentData.inscriptionId = String(inscriptionId);
        if (note) paymentData.note = note;
        if (date) paymentData.date = dateOf(date);

        const payment = await createPayment(paymentData);

        sendSuccess(res, payment, 'Payment created successfully', 201);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to create payment', 400);
    }
};

export const getAll = async (req: Request, res: Response): Promise<void> => {
    try {
        const payments = await getAllPayments();
        sendSuccess(res, payments, 'Payments retrieved successfully', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve payments', 500);
    }
};

// GET /payments/today -> money received from students today
export const getToday = async (_req: Request, res: Response): Promise<void> => {
    try {
        sendSuccess(res, await getTodayPayments(), 'Payments retrieved successfully', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve payments', 500);
    }
};

// GET /payments/receipts -> receipts that do not belong to a registration (page Reçus)
export const getReceipts = async (_req: Request, res: Response): Promise<void> => {
    try {
        sendSuccess(res, await getPaymentReceipts(), 'Receipts retrieved successfully', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve receipts', 500);
    }
};

// POST /payments/:id/restore -> puts back the deleted training registration this money was for
export const restore = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        sendSuccess(res, await restoreTraining(req.params.id, req.user?.name), 'Inscription rétablie', 201);
    } catch (error: any) {
        sendError(res, error.message, error.message, 400);
    }
};

export const getById = async (req: Request, res: Response): Promise<void> => {
    try {
        const { id } = req.params;
        const payment = await getPaymentById(id);
        sendSuccess(res, payment, 'Payment retrieved successfully', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve payment', 404);
    }
};

export const getAnalytics = async (req: Request, res: Response): Promise<void> => {
    try {
        const analytics = await getPaymentAnalytics();
        sendSuccess(res, analytics, 'Payment analytics retrieved successfully', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve payment analytics', 500);
    }
};
