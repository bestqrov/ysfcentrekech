import { amountOf, dateOf } from '../../utils/validate';
import { Request, Response } from 'express';
import {
    createInscription,
    getAllInscriptions,
    getInscriptionById,
    updateInscription,
    deleteInscription,
    getInscriptionMoney,
    payInstallment,
    getInscriptionAnalytics,
} from './inscriptions.service';
import { AuthRequest } from '../../middlewares/auth.middleware';
import { sendSuccess, sendError } from '../../utils/response';

export const create = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { studentId, type, category, amount, date, note } = req.body;

        // Validate required fields
        if (!studentId || !type || !category || amount === undefined) {
            sendError(
                res,
                'StudentId, type, category, and amount are required',
                'Validation error',
                400
            );
            return;
        }

        if (!['SOUTIEN', 'FORMATION', 'COMMUNICATION'].includes(type)) {
            sendError(res, 'Invalid type', 'Type must be SOUTIEN, FORMATION or COMMUNICATION', 400);
            return;
        }

        const inscriptionData: any = { studentId, type, category, amount: amountOf(amount), by: req.user?.name };
        if (date) inscriptionData.date = dateOf(date);
        if (note) inscriptionData.note = note;
        if (req.body.receiptOf) inscriptionData.receiptOf = String(req.body.receiptOf);

        if (req.body.installments) inscriptionData.installments = Number(req.body.installments);
        if (req.body.paidNow !== undefined) inscriptionData.paidNow = Number(req.body.paidNow);

        const inscription = await createInscription(inscriptionData);

        sendSuccess(res, inscription, 'Inscription created successfully', 201);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to create inscription', 400);
    }
};

export const getAll = async (req: Request, res: Response): Promise<void> => {
    try {
        const inscriptions = await getAllInscriptions();
        sendSuccess(res, inscriptions, 'Inscriptions retrieved successfully', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve inscriptions', 500);
    }
};

export const getById = async (req: Request, res: Response): Promise<void> => {
    try {
        const { id } = req.params;
        const inscription = await getInscriptionById(id);
        sendSuccess(res, inscription, 'Inscription retrieved successfully', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve inscription', 404);
    }
};

export const update = async (req: Request, res: Response): Promise<void> => {
    try {
        const { id } = req.params;
        const { type, category, amount, date, note } = req.body;

        if (type && !['SOUTIEN', 'FORMATION', 'COMMUNICATION', 'MIXTE'].includes(type)) {
            sendError(res, 'Invalid type', 'Type must be SOUTIEN, FORMATION or COMMUNICATION', 400);
            return;
        }

        const updateData: any = {};
        if (type) updateData.type = type;
        if (category) updateData.category = category;
        if (amount !== undefined) updateData.amount = amountOf(amount);
        if (date) updateData.date = dateOf(date);
        if (note !== undefined) updateData.note = note;

        if (req.body.installments) updateData.installments = Number(req.body.installments);

        const inscription = await updateInscription(id, updateData);

        sendSuccess(res, inscription, 'Inscription updated successfully', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to update inscription', 400);
    }
};

export const pay = async (req: Request, res: Response): Promise<void> => {
    try {
        const { amount, method, paidBefore, receiptOf } = req.body;
        const result = await payInstallment(req.params.id, {
            amount: Number(amount),
            method: String(method || 'Cash'),
            paidBefore: paidBefore === undefined ? undefined : Number(paidBefore),
            receiptOf: receiptOf ? String(receiptOf) : undefined,
        });
        sendSuccess(res, result, 'Paiement enregistré', 201);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to record the payment', 400);
    }
};

export const getMoney = async (req: Request, res: Response): Promise<void> => {
    try {
        sendSuccess(res, await getInscriptionMoney(req.params.id), 'Money received', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to read the payments', 404);
    }
};

export const remove = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { id } = req.params;
        const removeMoney = req.query.money === 'remove';
        if (removeMoney && req.user?.role !== 'ADMIN') {
            sendError(res, 'Permission denied', "Seul l'administrateur peut retirer l'argent des comptes", 403);
            return;
        }
        const result = await deleteInscription(id, removeMoney);
        sendSuccess(res, result, 'Inscription deleted successfully', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to delete inscription', 404);
    }
};

export const getAnalytics = async (req: Request, res: Response): Promise<void> => {
    try {
        const analytics = await getInscriptionAnalytics();
        sendSuccess(res, analytics, 'Analytics retrieved successfully', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve analytics', 500);
    }
};

