import prisma from '../../config/database';
import { localDate } from '../teacher-attendance/teacher-attendance.service';

// A training paid month by month: the total price is split over `installments` months,
// starting with the month of registration. Payments point to the inscription and cover
// the oldest months first. An inscription without installments (or with 1) was paid in
// full at registration, as before this existed.
export const MAX_INSTALLMENTS = 36;

export interface InstallmentRow {
    month: string;
    subject: string;
    amountDue: number;
    amountPaid: number;
    status: 'PENDING' | 'PARTIAL' | 'PAID';
    inscriptionId: string;
    number: number;
}

interface PlanSource { id: string; category: string; amount: number; date: Date; installments: number | null }

const cents = (n: number) => Math.round(n * 100) / 100;

export const isInstallmentPlan = (i: { installments: number | null }) => (i.installments || 0) > 1;

// Payment option of a training as sent by the pages: 1 = at once, n = over n months
export const parseInstallments = (value: unknown): number | undefined => {
    if (value === undefined || value === null || value === '') return undefined;
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > MAX_INSTALLMENTS) throw new Error(`Le nombre de mois doit être entre 1 et ${MAX_INSTALLMENTS}`);
    return n;
};

// Whole dirhams each month, the last month takes the rest: 1000 over 3 = 333, 333, 334
export const splitAmount = (amount: number, count: number) => {
    const part = Math.floor(amount / count);
    return Array.from({ length: count }, (_, i) => (i < count - 1 ? part : cents(amount - part * (count - 1))));
};

export const scheduleOf = (ins: PlanSource, paid: number): InstallmentRow[] => {
    const count = ins.installments || 1;
    let left = paid;
    return splitAmount(ins.amount, count).map((amountDue, i) => {
        const amountPaid = cents(Math.max(0, Math.min(left, amountDue)));
        left = cents(left - amountPaid);
        return {
            month: localDate(new Date(ins.date.getFullYear(), ins.date.getMonth() + i, 1)).slice(0, 7),
            subject: `${ins.category} (${i + 1}/${count})`,
            amountDue,
            amountPaid,
            status: amountPaid >= amountDue ? 'PAID' : amountPaid > 0 ? 'PARTIAL' : 'PENDING',
            inscriptionId: ins.id,
            number: i + 1,
        };
    });
};

export const paymentsOf = async (inscriptionIds: string[]) =>
    inscriptionIds.length
        ? prisma.payment.findMany({
            where: { inscriptionId: { in: inscriptionIds } },
            select: { inscriptionId: true, amount: true, receiptRef: true, receiptNo: true, date: true },
        })
        : [];

const totalFor = (payments: { inscriptionId: string | null; amount: number }[], id: string) =>
    cents(payments.filter(p => p.inscriptionId === id).reduce((s, p) => s + p.amount, 0));

export const paidFor = async (inscriptionId: string) => totalFor(await paymentsOf([inscriptionId]), inscriptionId);

// Adds what was really paid. amountOnReceipt: the money on the registration receipt
export const withPaid = async <T extends PlanSource & { receiptRef: string | null; receiptNo: number | null }>(list: T[]) => {
    const payments = await paymentsOf(list.filter(isInstallmentPlan).map(i => i.id));
    return list.map(i => {
        if (!isInstallmentPlan(i)) return { ...i, amountPaid: i.amount, remaining: 0, amountOnReceipt: i.amount };
        const amountPaid = totalFor(payments, i.id);
        return {
            ...i,
            amountPaid,
            remaining: Math.max(0, cents(i.amount - amountPaid)),
            amountOnReceipt: totalFor(payments.filter(p => i.receiptRef ? p.receiptRef === i.receiptRef : p.receiptNo !== null && p.receiptNo === i.receiptNo), i.id),
        };
    });
};

// Months of every training paid by installments, per student (Impayés, parents' page, reception)
export const installmentRowsByStudent = async (studentIds?: string[]) => {
    const plans = await prisma.inscription.findMany({
        where: { type: 'FORMATION', installments: { gt: 1 }, ...(studentIds ? { studentId: { in: studentIds } } : {}) },
        orderBy: { date: 'asc' },
    });
    const payments = await paymentsOf(plans.map(p => p.id));
    const out = new Map<string, InstallmentRow[]>();
    for (const p of plans) out.set(p.studentId, [...(out.get(p.studentId) || []), ...scheduleOf(p, totalFor(payments, p.id))]);
    return out;
};
