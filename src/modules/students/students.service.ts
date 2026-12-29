import { assertStudentLimit } from '../../utils/limits';
import { nextReceiptRef } from '../../utils/receiptNumber';
import { classifyPaymentNote, deletePayments } from '../payments/payments.service';
import { notArchived } from '../../utils/archived';
import { creditRegistrationMonth } from '../tuitions/registration-payment';
import { newProfileToken, newCardCode } from '../../utils/token';
import prisma from '../../config/database';
import { DOSSIER_NOTE } from './dossier.service';
import { getRevenueBreakdownForMonth } from '../payments/payments.service';

interface CreateStudentData {
    name: string;
    surname: string;
    phone?: string;
    email?: string;
    cin?: string;
    address?: string;
    birthDate?: Date;
    birthPlace?: string;
    fatherName?: string;
    motherName?: string;
    parentName?: string;
    parentPhone?: string;
    parentRelation?: string;
    schoolLevel?: string;
    currentSchool?: string;
    schoolYear?: string;
    subjects?: any;
    photo?: string;
    active?: boolean;
}

interface UpdateStudentData {
    name?: string;
    surname?: string;
    phone?: string;
    email?: string;
    cin?: string;
    address?: string;
    birthDate?: Date;
    birthPlace?: string;
    fatherName?: string;
    motherName?: string;
    parentName?: string;
    parentPhone?: string;
    parentRelation?: string;
    schoolLevel?: string;
    currentSchool?: string;
    schoolYear?: string;
    subjects?: any;
    photo?: string;
    active?: boolean;
}

export const createStudent = async (data: CreateStudentData & { inscriptionFee?: number; amountPaid?: number; pack?: boolean; department?: 'SOUTIEN' | 'COMMUNICATION' }) => {
    // Soutien subjects + Communication languages on one registration = "Reçu mixte" (client request)
    const keys = Object.keys((data.subjects || {}) as Record<string, number>);
    const comPrices = keys.filter(k => k.startsWith('com_')).reduce((sum, k) => sum + (Number((data.subjects as any)[k]) || 0), 0);
    const mixed = data.department !== 'COMMUNICATION' && keys.some(k => k.startsWith('com_')) && keys.some(k => !k.startsWith('com_'));
    const department = data.department === 'COMMUNICATION' ? 'COMMUNICATION' : mixed ? 'MIXTE' : 'SOUTIEN';
    await assertStudentLimit();
    // The registration and its payment are on one receipt
    const receiptRef = data.inscriptionFee !== undefined || data.amountPaid ? await nextReceiptRef(department) : null;
    return await prisma.$transaction(async (tx) => {
        // 1. Create Student
        const student = await tx.student.create({
            data: {
                profileToken: newProfileToken(),
                cardCode: newCardCode(),
                name: data.name,
                surname: data.surname,
                phone: data.phone,
                email: data.email,
                cin: data.cin,
                address: data.address,
                birthDate: data.birthDate,
                birthPlace: data.birthPlace,
                fatherName: data.fatherName,
                motherName: data.motherName,
                parentName: data.parentName,
                parentPhone: data.parentPhone,
                parentRelation: data.parentRelation,
                schoolLevel: data.schoolLevel,
                currentSchool: data.currentSchool,
                schoolYear: ['PRIMAIRE', 'COLLEGE', 'LYCEE'].includes(data.schoolLevel || '') ? data.schoolYear || undefined : undefined,
                subjects: data.subjects,
                photo: data.photo,
                active: data.active ?? true,
            },
        });

        // 2. Create Inscription if fee is provided
        if (data.inscriptionFee !== undefined) {
            await tx.inscription.create({
                data: {
                    studentId: student.id,
                    type: department,
                    category: data.schoolLevel || 'Unknown',
                    amount: data.inscriptionFee,
                    date: new Date(),
                    note: data.pack ? 'Inscription initiale (Pack)' : 'Inscription initiale', // « (Pack) » is read by the Reçus page
                    receiptRef,
                },
            });
        }

        // 3. Create Payment if amount is provided
        if (data.amountPaid !== undefined && data.amountPaid > 0) {
            // Reçu mixte: one receipt, but the money is split so the dashboard counts each
            // department: the first month of the languages goes to Communication, the
            // registration fee and the soutien subjects to Soutien.
            const comPart = mixed ? Math.min(comPrices, Math.max(0, data.amountPaid - (data.inscriptionFee || 0))) : 0;
            const parts: { amount: number; note: string }[] = department === 'COMMUNICATION'
                ? [{ amount: data.amountPaid, note: "Paiement à l'inscription (Communication)" }]
                : [
                    { amount: data.amountPaid - comPart, note: "Paiement à l'inscription" },
                    { amount: comPart, note: "Paiement à l'inscription (Communication)" },
                ].filter(p => p.amount > 0);
            for (const part of parts) {
                // Same mirror INCOME transaction as every other payment (Transactions page)
                const transaction = await tx.transaction.create({
                    data: {
                        type: 'INCOME',
                        amount: part.amount,
                        category: 'Paiement Scolarité',
                        description: `Paiement de ${data.name} ${data.surname} (CASH)`,
                        date: new Date(),
                    },
                });
                await tx.payment.create({
                    data: {
                        studentId: student.id,
                        amount: part.amount,
                        method: 'CASH', // Default to CASH for now
                        date: new Date(),
                        // « (Communication) » keeps languages income apart from soutien
                        note: part.note,
                        receiptRef,
                        transactionId: transaction.id,
                    },
                });
            }
        }

        // 4. The amount above the registration fee pays the first month of the subjects
        if (data.amountPaid && data.amountPaid > 0) {
            await creditRegistrationMonth(tx, student.id, data.subjects as any, data.inscriptionFee || 0, data.amountPaid, new Date());
        }

        return { ...student, receiptRef };
    });
};

export const getAllStudents = async () => {
    const students = await prisma.student.findMany({
        where: notArchived,
        include: {
            inscriptions: true,
        },
        orderBy: {
            createdAt: 'desc',
        },
    });

    return students;
};

export const getStudentById = async (id: string) => {
    const student = await prisma.student.findUnique({
        where: { id },
        include: {
            inscriptions: true,
            payments: true,
            attendances: true,
        },
    });

    if (!student) {
        throw new Error('Student not found');
    }

    return student;
};

export const updateStudent = async (id: string, data: UpdateStudentData) => {
    // Check if student exists
    const existingStudent = await prisma.student.findUnique({
        where: { id },
    });

    if (!existingStudent) {
        throw new Error('Student not found');
    }

    const student = await prisma.student.update({
        where: { id },
        data,
    });

    return student;
};

// Money received must stay in the accounts. A student with payments is therefore
// archived: gone from the lists, groups, cards and parents' links, while payments and
// receipts remain. A student without payments is really deleted.
// purge (admin, for a registration entered by mistake): deletes the student with the
// payments and their lines in Transactions, so both totals go down together.
export const deleteStudent = async (id: string, purge = false) => {
    const student = await prisma.student.findUnique({ where: { id }, include: { payments: true } });
    if (!student) throw new Error('Student not found');

    // The groups keep their own list of student ids
    await prisma.student.update({ where: { id }, data: { groups: { set: [] } } });

    if (student.payments.length && !purge) {
        await prisma.student.update({
            where: { id },
            data: { active: false, archivedAt: new Date(), cardCode: null, profileToken: null, familyToken: null },
        });
        return { archived: true, payments: student.payments.length, message: 'Élève retiré, paiements conservés' };
    }

    await deletePayments(student.payments, student);
    await prisma.student.delete({ where: { id } });
    return { archived: false, payments: student.payments.length, message: 'Student deleted successfully' };
};

// Removed students whose payments are still counted: the admin can take the money out
export const getRemovedStudents = async () => {
    const students = await prisma.student.findMany({
        where: { archivedAt: { gt: new Date(0) }, payments: { some: {} } },
        select: { id: true, name: true, surname: true, archivedAt: true, schoolLevel: true, payments: { select: { amount: true, note: true } } },
        orderBy: { archivedAt: 'desc' },
    });
    return students.map(({ payments, schoolLevel, ...s }) => ({
        id: s.id,
        name: `${s.name} ${s.surname && s.surname !== '.' ? s.surname : ''}`.trim(),
        archivedAt: s.archivedAt,
        kind: !schoolLevel && payments.some(p => classifyPaymentNote(p.note) === 'FORMATION') ? 'FORMATION' : 'SOUTIEN',
        amount: Math.round(payments.reduce((t, p) => t + p.amount, 0) * 100) / 100,
    }));
};

// Helpers removed as global pricing is deprecated

export const getStudentAnalytics = async () => {
    // Soutien students only (formation trainees have no school level and no SOUTIEN inscription)
    const soutienIds = new Set((await prisma.inscription.findMany({ where: { type: { in: ['SOUTIEN', 'MIXTE'] }, student: notArchived }, select: { studentId: true } })).map(i => i.studentId));
    const withLevel = await prisma.student.findMany({ where: { schoolLevel: { not: null }, ...notArchived }, select: { id: true, schoolLevel: true } });
    withLevel.filter(st => st.schoolLevel).forEach(st => soutienIds.add(st.id));
    const totalStudents = soutienIds.size;
    const totalInscriptions = await prisma.inscription.count({
        where: { type: { in: ['SOUTIEN', 'MIXTE'] } }
    });

    // Actual Soutien revenue collected THIS MONTH — not a theoretical sum of
    // every active student's configured subject prices (that counted money
    // whether or not it was ever actually paid, and never went down when
    // students didn't pay). Classified from real Payment records — see
    // classifyPaymentNote in payments.service.ts for the full mapping of
    // every payment-creating code path to Soutien/Formation/Other, which is
    // the single source of truth shared with the admin dashboard so the two
    // never drift apart.
    const { soutien: monthlyRevenue } = await getRevenueBreakdownForMonth();

    // Get recent inscriptions
    const recentInscriptions = await prisma.inscription.findMany({
        where: { type: { in: ['SOUTIEN', 'MIXTE'] } },
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
            student: true
        }
    });

    const recentInscriptionsWithTotal = recentInscriptions.map(inscription => {
        let totalAmount = inscription.amount;
        const student = inscription.student;

        const onReceipt = inscription.subjects ?? student?.subjects;
        if (onReceipt && !inscription.note?.startsWith(DOSSIER_NOTE)) {
            const subjects = onReceipt as Record<string, any>;
            for (const [subject, value] of Object.entries(subjects)) {
                if (typeof value === 'number') {
                    totalAmount += value;
                }
            }
        }

        return {
            ...inscription,
            amount: totalAmount
        };
    });

    return {
        totalStudents,
        totalInscriptions,
        totalRevenue: monthlyRevenue,
        recentInscriptions: recentInscriptionsWithTotal,
    };
};
