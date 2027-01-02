import { amountOf, dateOf } from '../../utils/validate';

import { Request, Response } from 'express';
import {
    createSalaryPayment,
    generateMonthlySalaries,
    listSalaryPayments,
    paySalaryPayment,
    deleteSalaryPayment,
} from './salary-payments.service';
import { calculateSalaries } from './salary-calculation';
import { sendSuccess, sendError } from '../../utils/response';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

// GET /payments/salary/calculation?month=YYYY-MM -> what each person should get, and why
export const salaryCalculation = async (req: Request, res: Response): Promise<void> => {
    try {
        const month = String(req.query.month || '');
        if (!MONTH.test(month)) { sendError(res, 'month (YYYY-MM) is required', 'Invalid request', 400); return; }
        sendSuccess(res, await calculateSalaries(month));
    } catch (error: any) {
        sendError(res, error.message, 'Failed to calculate salaries', 500);
    }
};

export const createSalary = async (req: Request, res: Response): Promise<void> => {
    try {
        const data = req.body || {};
        if (!MONTH.test(String(data.month || ''))) { sendError(res, 'month (YYYY-MM) is required', 'Invalid request', 400); return; }
        data.amount = amountOf(data.amount, { zero: false });
        if (data.date) data.date = dateOf(data.date);
        const result = await createSalaryPayment(data);
        sendSuccess(res, result, 'Salary payment recorded successfully', 201);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to record salary payment', 400);
    }
};

export const generateSalaries = async (req: Request, res: Response): Promise<void> => {
    try {
        const { month } = req.body;
        if (!MONTH.test(String(month || ''))) {
            sendError(res, 'month (YYYY-MM) is required', 'Invalid request', 400);
            return;
        }
        const result = await generateMonthlySalaries(month);
        sendSuccess(res, result, `${result.created} salaire(s) généré(s)`, 201);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to generate salaries', 400);
    }
};

export const listSalaries = async (req: Request, res: Response): Promise<void> => {
    try {
        const { month } = req.query;
        const result = await listSalaryPayments(month as string | undefined);
        sendSuccess(res, result, 'Salary payments fetched');
    } catch (error: any) {
        sendError(res, error.message, 'Failed to fetch salary payments', 400);
    }
};

export const paySalary = async (req: Request, res: Response): Promise<void> => {
    try {
        const { id } = req.params;
        const result = await paySalaryPayment(id);
        sendSuccess(res, result, 'Salary marked as paid');
    } catch (error: any) {
        sendError(res, error.message, 'Failed to pay salary', 400);
    }
};

export const deleteSalary = async (req: Request, res: Response): Promise<void> => {
    try {
        const { id } = req.params;
        const result = await deleteSalaryPayment(id);
        sendSuccess(res, result, 'Salary payment deleted');
    } catch (error: any) {
        sendError(res, error.message, 'Failed to delete salary payment', 400);
    }
};
