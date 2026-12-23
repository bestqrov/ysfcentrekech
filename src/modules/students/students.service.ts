import { assertStudentLimit } from '../../utils/limits';
import { creditRegistrationMonth } from '../tuitions/registration-payment';
import { newProfileToken, newCardCode } from '../../utils/token';
import prisma from '../../config/database';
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
    subjects?: any;
    photo?: string;
    active?: boolean;
}

export const createStudent = async (data: CreateStudentData & { inscriptionFee?: number; amountPaid?: number }) => {
    await assertStudentLimit();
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
                subjects: data.subjects,
                photo: data.photo,
                active: data.active ?? true,
            },
        });

        // 2. Create Inscription if fee is provided
        console.log('DEBUG: inscriptionFee is', data.inscriptionFee);
        if (data.inscriptionFee !== undefined) {
            console.log('DEBUG: Creating inscription...');
            await tx.inscription.create({
                data: {
                    studentId: student.id,
                    type: 'SOUTIEN',
                    category: data.schoolLevel || 'Unknown',
                    amount: data.inscriptionFee,
                    date: new Date(),
                    note: 'Inscription initiale',
                },
            });
            console.log('DEBUG: Inscription created.');
        }

        // 3. Create Payment if amount is provided
        if (data.amountPaid !== undefined && data.amountPaid > 0) {
            await tx.payment.create({
                data: {
                    studentId: student.id,
                    amount: data.amountPaid,
                    method: 'CASH', // Default to CASH for now
                    date: new Date(),
                    note: 'Paiement à l\'inscription',
                },
            });
            // Same mirror INCOME transaction as every other payment (Transactions page)
            await tx.transaction.create({
                data: {
                    type: 'INCOME',
                    amount: data.amountPaid,
                    category: 'Paiement Scolarité',
                    description: `Paiement de ${data.name} ${data.surname} (CASH)`,
                    date: new Date(),
                },
            });
        }

        // 4. The amount above the registration fee pays the first month of the subjects
        if (data.amountPaid && data.amountPaid > 0) {
            await creditRegistrationMonth(tx, student.id, data.subjects as any, data.inscriptionFee || 0, data.amountPaid, new Date());
        }

        return student;
    });
};

export const getAllStudents = async () => {
    const students = await prisma.student.findMany({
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

export const deleteStudent = async (id: string) => {
    // Check if student exists
    const existingStudent = await prisma.student.findUnique({
        where: { id },
    });

    if (!existingStudent) {
        throw new Error('Student not found');
    }

    await prisma.student.delete({
        where: { id },
    });

    return { message: 'Student deleted successfully' };
};

// Helpers removed as global pricing is deprecated

export const getStudentAnalytics = async () => {
    // Soutien students only (formation trainees have no school level and no SOUTIEN inscription)
    const soutienIds = new Set((await prisma.inscription.findMany({ where: { type: 'SOUTIEN' }, select: { studentId: true } })).map(i => i.studentId));
    const withLevel = await prisma.student.findMany({ where: { schoolLevel: { not: null } }, select: { id: true, schoolLevel: true } });
    withLevel.filter(st => st.schoolLevel).forEach(st => soutienIds.add(st.id));
    const totalStudents = soutienIds.size;
    const totalInscriptions = await prisma.inscription.count({
        where: { type: 'SOUTIEN' }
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
        where: { type: 'SOUTIEN' },
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
            student: true
        }
    });

    const recentInscriptionsWithTotal = recentInscriptions.map(inscription => {
        let totalAmount = inscription.amount;
        const student = inscription.student;

        if (student && student.subjects) {
            const subjects = student.subjects as Record<string, any>;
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
