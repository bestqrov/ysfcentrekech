import prisma from '../../config/database';
import { Inscription, InscriptionType } from '@prisma/client';
import { nextReceiptRef } from '../../utils/receiptNumber';
import { withChange } from '../students/dossier.service';
import { createPayment, deletePayments, studentReceipts } from '../payments/payments.service';
import { MAX_INSTALLMENTS, isInstallmentPlan, paidFor, scheduleOf, splitAmount, withPaid } from './installments';

interface CreateInscriptionData {
    studentId: string;
    type: InscriptionType;
    category: string;
    amount: number;
    date?: Date;
    note?: string;
    receiptOf?: string; // inscription already on the same receipt: share its number
    installments?: number; // months over which a training is paid
    paidNow?: number; // with installments: money received at registration (default: first month)
    by?: string; // who registers, for the history of the dossier
}

interface UpdateInscriptionData {
    type?: InscriptionType;
    category?: string;
    amount?: number;
    date?: Date;
    note?: string;
    installments?: number;
}

const checkInstallments = (n: number) => {
    if (!Number.isInteger(n) || n < 2 || n > MAX_INSTALLMENTS) throw new Error(`Le nombre de mois doit être entre 2 et ${MAX_INSTALLMENTS}`);
};

// Category validation rules
const SOUTIEN_CATEGORIES = [
    'math',
    'physique',
    'svt',
    'francais',
    'anglais',
    'calcul_mental',
    'couran',
    'autre',
];



const validateCategory = (type: InscriptionType, category: string): void => {
    if (type === 'SOUTIEN' && !SOUTIEN_CATEGORIES.includes(category)) {
        // Optional: you might want to relax this too or keep it if strictly controlled
        // For now preventing error, leaving SOUTIEN as is unless requested
        // But matching seed data suggestion:
        // throw new Error(...)
    }

    // FORMATION validation removed to allow dynamic formation names
};

export const createInscription = async (data: CreateInscriptionData) => {
    const { studentId, type, category, amount, date, note } = data;

    // Validate category based on type
    validateCategory(type, category);

    const installments = data.installments && data.installments !== 1 ? data.installments : undefined;
    if (installments !== undefined) {
        if (type !== 'FORMATION') throw new Error('Le paiement par mois est réservé aux formations');
        checkInstallments(installments);
        if (!(amount > 0)) throw new Error('Le prix de la formation doit être supérieur à 0');
    }
    const paidNow = installments ? data.paidNow ?? splitAmount(amount, installments)[0] : amount;
    if (!Number.isFinite(paidNow) || paidNow < 0 || (installments && paidNow > amount)) {
        throw new Error(`Le montant payé doit être entre 0 et ${amount} DH`);
    }

    // Check if student exists
    const student = await prisma.student.findUnique({
        where: { id: studentId },
    });

    if (!student) {
        throw new Error('Student not found');
    }

    const sameReceipt = data.receiptOf
        ? await prisma.inscription.findUnique({ where: { id: data.receiptOf }, select: { studentId: true, receiptRef: true } })
        : null;
    const receiptRef = (sameReceipt?.studentId === studentId ? sameReceipt.receiptRef : null) ?? (await nextReceiptRef(type));

    const inscription = await prisma.inscription.create({
        data: {
            studentId,
            type,
            category,
            amount,
            date: date || new Date(),
            note,
            receiptRef,
            installments,
        },
        include: {
            student: true,
        },
    });

    // Added to an existing dossier: written in its history, with the date. (A new trainee is
    // created just before; several trainings taken together share a receipt.)
    const known = Date.now() - student.createdAt.getTime() > 60_000
        || (!data.receiptOf && (await prisma.inscription.count({ where: { studentId, id: { not: inscription.id } } })) > 0);
    if (known) {
        await prisma.student.update({ where: { id: studentId }, data: { active: true, history: withChange(student.history, `+ ${type === 'FORMATION' ? 'Formation' : 'Inscription'} : ${category} (${amount} DH)`, data.by) } });
    }

    // Automatically create a payment for the inscription amount
    // checking if amount > 0 to avoid zero-value payments if that's undesired, 
    // but usually inscription implies payment.
    if (paidNow > 0) {
        try {
            await createPayment({
                studentId,
                amount: paidNow,
                method: 'CASH', // Default to CASH
                date: date || new Date(),
                note: `Paiement pour inscription: ${type} - ${category}`,
                receiptRef,
                inscriptionId: inscription.id,
            });
        } catch (error) {
            console.error('Failed to auto-create payment for inscription:', error);
            // We don't throw here to avoid failing the inscription if payment fails,
            // but ideally they should be in a transaction.
            // For now, logging is sufficient as per current consistency level.
        }
    }

    return inscription;
};

export const getAllInscriptions = async () => {
    const inscriptions = await prisma.inscription.findMany({
        include: {
            student: true,
        },
        orderBy: {
            createdAt: 'desc',
        },
    });

    return withPaid(inscriptions);
};

export const getInscriptionById = async (id: string) => {
    const inscription = await prisma.inscription.findUnique({
        where: { id },
        include: {
            student: true,
        },
    });

    if (!inscription) {
        throw new Error('Inscription not found');
    }

    const [detail] = await withPaid([inscription]);
    return { ...detail, schedule: isInstallmentPlan(inscription) ? scheduleOf(inscription, detail.amountPaid) : [] };
};

export const updateInscription = async (
    id: string,
    data: UpdateInscriptionData
) => {
    // Check if inscription exists
    const existingInscription = await prisma.inscription.findUnique({
        where: { id },
    });

    if (!existingInscription) {
        throw new Error('Inscription not found');
    }

    // Validate category if type or category is being updated
    const newType = data.type || existingInscription.type;
    const newCategory = data.category || existingInscription.category;
    validateCategory(newType, newCategory);

    if (isInstallmentPlan(existingInscription)) {
        if (data.installments !== undefined) checkInstallments(data.installments);
        const paid = await paidFor(id);
        if (data.amount !== undefined && (!(data.amount > 0) || data.amount < paid)) {
            throw new Error(`${paid} DH sont déjà payés : le prix ne peut pas être inférieur`);
        }
    } else if (data.installments !== undefined) {
        throw new Error('Cette inscription est déjà enregistrée comme payée en une fois');
    }

    const inscription = await prisma.inscription.update({
        where: { id },
        data,
        include: {
            student: true,
        },
    });

    return inscription;
};

// Money received for a training paid by months. paidBefore is the total the page showed:
// if someone else recorded a payment meanwhile, it is refused instead of counted twice.
export const payInstallment = async (
    id: string,
    data: { amount: number; method: string; paidBefore?: number; receiptOf?: string }
) => {
    const inscription = await prisma.inscription.findUnique({ where: { id } });
    if (!inscription) throw new Error('Inscription not found');
    if (!isInstallmentPlan(inscription)) throw new Error('Cette inscription est déjà payée');
    if (!Number.isFinite(data.amount) || data.amount <= 0) throw new Error('Montant invalide');

    const paid = await paidFor(id);
    if (data.paidBefore !== undefined && Math.abs(data.paidBefore - paid) > 0.001) {
        throw new Error('Un autre paiement vient d\'être enregistré : rechargez la page');
    }
    const remaining = Math.round((inscription.amount - paid) * 100) / 100;
    if (data.amount > remaining) throw new Error(`Le montant dépasse le reste à payer (${remaining} DH)`);

    const before = scheduleOf(inscription, paid);
    const after = scheduleOf(inscription, paid + data.amount);
    const lines = after
        .map((row, i) => ({ month: row.month, subject: row.subject, number: row.number, amount: Math.round((row.amountPaid - before[i].amountPaid) * 100) / 100 }))
        .filter(l => l.amount > 0);
    const first = lines[0].number, last = lines[lines.length - 1].number;

    const sameReceipt = data.receiptOf
        ? await prisma.payment.findUnique({ where: { id: data.receiptOf }, select: { studentId: true, receiptRef: true } })
        : null;
    const payment = await createPayment({
        studentId: inscription.studentId,
        amount: data.amount,
        method: data.method,
        note: `Versement formation: ${inscription.category} (mois ${first === last ? first : `${first} à ${last}`} sur ${inscription.installments})`,
        inscriptionId: id,
        receiptRef: sameReceipt?.studentId === inscription.studentId ? sameReceipt.receiptRef : undefined,
    });
    return {
        paymentId: payment.id,
        receiptRef: payment.receiptRef,
        lines,
        amountPaid: Math.round((paid + data.amount) * 100) / 100,
        remaining: Math.round((remaining - data.amount) * 100) / 100,
    };
};

// Money received for one registration. Payments made before they were linked to it are
// recognised by the text written at registration, and the receipt number when there is one.
const paymentsFor = async (i: Inscription) => {
    const payments = await prisma.payment.findMany({ where: { studentId: i.studentId } });
    const linked = payments.filter(p => p.inscriptionId === i.id);
    if (linked.some(p => p.note?.startsWith('Paiement pour inscription:'))) return linked;
    const old = payments.filter(p => !p.inscriptionId && (p.note === `Paiement pour inscription: ${i.type} - ${i.category}`
        || (i.type === 'SOUTIEN' && p.note === "Paiement à l'inscription")
        || (i.type === 'COMMUNICATION' && p.note === "Paiement à l'inscription (Communication)")
        || (i.type === 'MIXTE' && p.note?.startsWith("Paiement à l'inscription"))));
    const sameReceipt = old.filter(p => (i.receiptRef && p.receiptRef === i.receiptRef) || (i.receiptNo && p.receiptNo === i.receiptNo));
    // Reçu mixte: its money is in two payments (Soutien part + Communication part)
    if (i.type === 'MIXTE' && sameReceipt.length) return [...linked, ...sameReceipt];
    const first = sameReceipt[0] ?? old.find(p => Math.abs(p.date.getTime() - i.date.getTime()) < 60_000);
    return first ? [...linked, first] : linked;
};

export const getInscriptionMoney = async (id: string) => {
    const inscription = await prisma.inscription.findUnique({ where: { id } });
    if (!inscription) throw new Error('Inscription not found');
    const payments = await paymentsFor(inscription);
    return { count: payments.length, amount: Math.round(payments.reduce((t, p) => t + p.amount, 0) * 100) / 100 };
};

// removeMoney (admin, trainings only): also takes its payments out of the accounts.
// Otherwise the money received stays counted.
export const deleteInscription = async (id: string, removeMoney = false) => {
    const inscription = await prisma.inscription.findUnique({ where: { id }, include: { student: true } });
    if (!inscription) throw new Error('Inscription not found');
    if (removeMoney) {
        // A soutien payment also covers the first month of the subjects
        if (inscription.type !== 'FORMATION') throw new Error("Pour retirer l'argent, supprimez l'élève depuis Élèves");
        await deletePayments(await paymentsFor(inscription), inscription.student);
    }
    await prisma.inscription.delete({ where: { id } });
    return { message: 'Inscription deleted successfully' };
};

export const getInscriptionAnalytics = async () => {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // Daily stats
    const dailyInscriptions = await prisma.inscription.findMany({
        where: {
            createdAt: {
                gte: startOfDay,
            },
        },
    });

    const dailyCount = dailyInscriptions.length;
    const dailyTotal = dailyInscriptions.reduce((sum, ins) => sum + ins.amount, 0);
    const dailySoutien = dailyInscriptions.filter(i => i.type === 'SOUTIEN' || i.type === 'MIXTE').length;
    const dailyFormation = dailyInscriptions.filter(i => i.type === 'FORMATION').length;

    // Monthly stats
    const monthlyInscriptions = await prisma.inscription.findMany({
        where: {
            createdAt: {
                gte: startOfMonth,
            },
        },
    });

    const monthlyCount = monthlyInscriptions.length;
    const monthlyTotal = monthlyInscriptions.reduce((sum, ins) => sum + ins.amount, 0);
    const monthlySoutien = monthlyInscriptions.filter(i => i.type === 'SOUTIEN' || i.type === 'MIXTE').length;
    const monthlyFormation = monthlyInscriptions.filter(i => i.type === 'FORMATION').length;

    return {
        receivedToday: await studentReceipts(startOfDay),
        daily: {
            count: dailyCount,
            total: dailyTotal,
            soutien: dailySoutien,
            formation: dailyFormation,
        },
        monthly: {
            count: monthlyCount,
            total: monthlyTotal,
            soutien: monthlySoutien,
            formation: monthlyFormation,
        },
    };
};

