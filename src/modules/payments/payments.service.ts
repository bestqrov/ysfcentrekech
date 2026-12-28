import { Payment } from '@prisma/client';
import prisma from '../../config/database';

interface CreatePaymentData {
    studentId: string;
    amount: number;
    method: string;
    note?: string;
    date?: Date;
    inscriptionId?: string; // registration this money is for
    receiptRef?: string | null; // payments printed on one receipt share its number
}

import { createTransaction, getMonthlyTransactionStats } from '../transactions/transactions.service';
import { nextReceiptRef, type ReceiptType } from '../../utils/receiptNumber';
import { calculateTeacherSalaries } from './salary-calculation';
import { localDate } from '../teacher-attendance/teacher-attendance.service';

// Series of a payment's receipt. A note that does not say it (payment typed by hand):
// a trainee who only follows trainings is FORMATION, everyone else SOUTIEN
const receiptTypeOf = async (data: CreatePaymentData): Promise<ReceiptType> => {
    const category = data.inscriptionId ? 'OTHER' : classifyPaymentNote(data.note);
    if (category !== 'OTHER') return category;
    const types = await prisma.inscription.findMany({
        where: { studentId: data.studentId, ...(data.inscriptionId ? { id: data.inscriptionId } : {}) },
        select: { type: true },
    });
    if (types.length && types.every(i => i.type === 'FORMATION')) return 'FORMATION';
    if (types.length && types.every(i => i.type === 'COMMUNICATION')) return 'COMMUNICATION';
    return 'SOUTIEN';
};

export const createPayment = async (data: CreatePaymentData) => {
    const { studentId, amount, method, note } = data;
    const date = data.date || new Date();

    // Check if student exists
    const student = await prisma.student.findUnique({
        where: { id: studentId },
    });

    if (!student) {
        throw new Error('Student not found');
    }

    if (data.inscriptionId && !(await prisma.inscription.count({ where: { id: data.inscriptionId, studentId } }))) {
        throw new Error('Inscription not found');
    }

    // Mirror INCOME transaction, linked so both can be corrected together
    const transaction = await createTransaction({
        type: 'INCOME',
        amount,
        category: 'Paiement Scolarité',
        description: `Paiement de ${student.name} ${student.surname} (${method})`,
        date,
    });

    return prisma.payment.create({
        data: {
            studentId,
            amount,
            method,
            note,
            date,
            inscriptionId: data.inscriptionId,
            transactionId: transaction.id,
            receiptRef: data.receiptRef ?? (await nextReceiptRef(await receiptTypeOf(data))),
        },
        include: {
            student: true,
        },
    });
};

// Takes money out of the accounts: the payments and their INCOME lines in Transactions
export const deletePayments = async (payments: Payment[], student: { name: string; surname: string }) => {
    for (const p of payments) {
        await deleteMirrorTransaction(p, `Paiement de ${student.name} ${student.surname} (${p.method})`);
        await prisma.payment.deleteMany({ where: { id: p.id } });
    }
};

// Payments recorded before transactionId existed are matched on their exact text,
// amount and moment
const deleteMirrorTransaction = async (p: Payment, description: string) => {
    if (p.transactionId) {
        await prisma.transaction.deleteMany({ where: { id: p.transactionId } });
        return;
    }
    const near = 5000;
    const match = await prisma.transaction.findFirst({
        where: {
            type: 'INCOME', category: 'Paiement Scolarité', amount: p.amount, description,
            date: { gte: new Date(p.date.getTime() - near), lte: new Date(p.date.getTime() + near) },
        },
    });
    if (match) await prisma.transaction.deleteMany({ where: { id: match.id } });
};

export const getAllPayments = async () => {
    const payments = await prisma.payment.findMany({
        include: {
            student: true,
        },
        orderBy: {
            createdAt: 'desc',
        },
    });

    return payments;
};

// Payments received today, latest first (secretary dashboard). Same day as
// studentReceipts, and only what a receipt needs: no other student data.
export const getTodayPayments = async () => {
    const now = new Date();
    return prisma.payment.findMany({
        where: { date: { gte: dayOf(now), lt: dayOf(now, 1) } },
        select: {
            id: true, studentId: true, amount: true, method: true, note: true, date: true, createdAt: true,
            receiptRef: true, receiptNo: true,
            student: { select: { name: true, surname: true } },
        },
        orderBy: { createdAt: 'desc' },
    });
};

export const getPaymentById = async (id: string) => {
    const payment = await prisma.payment.findUnique({
        where: { id },
        include: {
            student: true,
        },
    });

    if (!payment) {
        throw new Error('Payment not found');
    }

    return payment;
};

// Payment has no type/category column of its own, so "is this Soutien or
// Formation money" is inferred from the note every payment-creating code
// path already writes — this is the one place that mapping is defined, so
// every consumer (dashboard, cash-flow detail, analytics) agrees:
//   - "Mensualité ..."                         -> markTuitionPayment (tuitions.service.ts)
//   - "Paiement à l'inscription"                -> createStudent (students.service.ts, Soutien registration only — Formation registration never sets amountPaid there)
//   - "Paiement pour inscription: SOUTIEN ..."   -> createInscription (inscriptions.service.ts)
//   - "Paiement pour inscription: FORMATION ..." -> createInscription (inscriptions.service.ts)
//   - "Versement formation: ..."              -> payInstallment (inscriptions.service.ts)
//   - "[recu:Soutien:...] ..." / "[recu:Formation:...] ..." -> reçu reconciliation (admin/finance/recu page)
// Anything else (e.g. the generic "Ajouter un paiement" form, free text) is
// "OTHER" from this function alone — getRevenueBreakdownForMonth below adds
// a fallback for that case based on the student's own Inscription history.
export type PaymentCategory = 'SOUTIEN' | 'FORMATION' | 'COMMUNICATION' | 'OTHER';

export const classifyPaymentNote = (note: string | null | undefined): PaymentCategory => {
    if (!note) return 'OTHER';
    // Communication (languages) first: its notes also start with « Mensualité » / « Paiement à l'inscription »
    if (note.startsWith('Mensualité Communication')) return 'COMMUNICATION';
    if (note.startsWith("Paiement à l'inscription (Communication)")) return 'COMMUNICATION';
    if (note.startsWith('Paiement pour inscription: COMMUNICATION')) return 'COMMUNICATION';
    if (note.startsWith('[recu:Communication:')) return 'COMMUNICATION';
    if (note.startsWith('Mensualité')) return 'SOUTIEN';
    if (note.startsWith("Paiement à l'inscription")) return 'SOUTIEN';
    if (note.startsWith('Paiement pour inscription: SOUTIEN')) return 'SOUTIEN';
    if (note.startsWith('Paiement pour inscription: FORMATION')) return 'FORMATION';
    if (note.startsWith('Versement formation:')) return 'FORMATION';
    if (note.startsWith('[recu:Soutien:')) return 'SOUTIEN';
    // Correction made on a Reçu mixte: counted with Soutien (its registration fee)
    if (note.startsWith('[recu:Mixte:')) return 'SOUTIEN';
    if (note.startsWith('[recu:Formation:')) return 'FORMATION';
    return 'OTHER';
};

export const getRevenueBreakdownForMonth = () => {
    const now = new Date();
    return getRevenueBreakdown(new Date(now.getFullYear(), now.getMonth(), 1), new Date(now.getFullYear(), now.getMonth() + 1, 1));
};

export const getRevenueBreakdown = async (from: Date, before: Date): Promise<{ soutien: number; formation: number; communication: number; other: number }> => {
    const payments = await prisma.payment.findMany({
        where: { date: { gte: from, lt: before } },
        select: { studentId: true, amount: true, note: true },
    });

    // Notes cover every payment made through a dedicated flow (mensualité,
    // inscription, reçu). But a payment can also be recorded through the
    // generic "Ajouter un paiement" form against an existing student with
    // arbitrary/empty free text — that note won't match any known prefix.
    // For those, fall back to the student's own Inscription history: if
    // they've only ever been enrolled in one type (the overwhelmingly common
    // case), attribute the payment there instead of dumping it in OTHER.
    const unclassifiedStudentIds = Array.from(
        new Set(
            payments
                .filter((p) => classifyPaymentNote(p.note) === 'OTHER')
                .map((p) => p.studentId)
        )
    );
    const inscriptionTypesByStudent = new Map<string, Set<string>>();
    if (unclassifiedStudentIds.length > 0) {
        const inscriptions = await prisma.inscription.findMany({
            where: { studentId: { in: unclassifiedStudentIds } },
            select: { studentId: true, type: true },
        });
        for (const ins of inscriptions) {
            const set = inscriptionTypesByStudent.get(ins.studentId) ?? new Set<string>();
            set.add(ins.type);
            inscriptionTypesByStudent.set(ins.studentId, set);
        }
    }

    const classifyWithFallback = (payment: { studentId: string; note: string | null }): PaymentCategory => {
        const byNote = classifyPaymentNote(payment.note);
        if (byNote !== 'OTHER') return byNote;

        const types = inscriptionTypesByStudent.get(payment.studentId);
        if (types && types.size === 1) {
            const [onlyType] = types;
            if (onlyType === 'SOUTIEN') return 'SOUTIEN';
            if (onlyType === 'FORMATION') return 'FORMATION';
            if (onlyType === 'COMMUNICATION') return 'COMMUNICATION';
        }
        return 'OTHER';
    };

    const breakdown = { soutien: 0, formation: 0, communication: 0, other: 0 };
    for (const payment of payments) {
        const category = classifyWithFallback(payment);
        if (category === 'SOUTIEN') breakdown.soutien += payment.amount;
        else if (category === 'FORMATION') breakdown.formation += payment.amount;
        else if (category === 'COMMUNICATION') breakdown.communication += payment.amount;
        else breakdown.other += payment.amount;
    }
    return breakdown;
};

// Income entered by hand in Transactions (e.g. books sold). Payments already create
// their own mirror INCOME transaction ('Paiement Scolarité'), so those are excluded.
const manualIncomeBetween = async (from: Date, before: Date) =>
    (await prisma.transaction.aggregate({
        where: { type: 'INCOME', category: { not: 'Paiement Scolarité' }, date: { gte: from, lt: before } },
        _sum: { amount: true },
    }))._sum.amount || 0;

const dayOf = (d: Date, offset = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset);

// Money received from students on one day (the secretary's till: no other income)
export const studentReceipts = async (day: Date) => {
    const received = await getRevenueBreakdown(dayOf(day), dayOf(day, 1));
    return { ...received, total: received.soutien + received.formation + received.communication + received.other };
};

const receiptsOfDay = async (day: Date) => {
    const [students, manual] = await Promise.all([studentReceipts(day), manualIncomeBetween(dayOf(day), dayOf(day, 1))]);
    return { soutien: students.soutien, formation: students.formation, communication: students.communication, other: students.other + manual, total: students.total + manual };
};

export const getPaymentAnalytics = async () => {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    endOfMonth.setHours(23, 59, 59, 999);


    // Get total payments this month
    const paymentsThisMonth = await prisma.payment.aggregate({
        where: {
            date: {
                gte: startOfMonth,
                lte: endOfMonth
            }
        },
        _sum: {
            amount: true
        }
    });


    const totalReceived = paymentsThisMonth._sum.amount || 0;

    // Get transaction stats for this month
    const transactionStats = await getMonthlyTransactionStats();

    // Get teacher expenses
    const teacherExpenses = (await calculateTeacherSalaries(localDate(now).slice(0, 7))).reduce((s, l) => s + (l.amount || 0), 0);

    // Total expenses should simply be the tracked EXPENSE transactions
    // We should NOT add theoretical teacher expenses to the "Actual Cash Out"
    const totalExpenses = transactionStats.totalExpense;

    const revenueBreakdown = await getRevenueBreakdownForMonth();

    const manualIncome = await manualIncomeBetween(startOfMonth, new Date(now.getFullYear(), now.getMonth() + 1, 1));

    const [today, yesterday] = await Promise.all([receiptsOfDay(now), receiptsOfDay(dayOf(now, -1))]);

    return {
        today,
        receivedYesterday: yesterday.total,
        totalReceivedMonth: totalReceived + manualIncome,
        manualIncomeMonth: manualIncome,
        totalExpenses: totalExpenses,
        totalIncome: transactionStats.totalIncome,
        teacherExpenses: teacherExpenses, // Keep this as "Projected" or "Liabilities"
        otherExpenses: transactionStats.totalExpense,
        soutienRevenueMonth: revenueBreakdown.soutien,
        formationRevenueMonth: revenueBreakdown.formation,
        communicationRevenueMonth: revenueBreakdown.communication,
        otherRevenueMonth: revenueBreakdown.other + manualIncome,
    };
};
