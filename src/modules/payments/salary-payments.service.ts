
import prisma from '../../config/database';
import { createTransaction } from '../transactions/transactions.service';

interface CreateSalaryData {
    personnelId: string;
    personnelType: 'TEACHER' | 'SECRETARY';
    amount: number;
    month: string;
    salaryType?: string;
    method?: string;
    note?: string;
    date?: Date;
}

export const createSalaryPayment = async (data: CreateSalaryData) => {
    const { personnelId, personnelType, amount, month, salaryType, date } = data;

    // Verify personnel exists
    let personnelName = '';
    if (personnelType === 'TEACHER') {
        const teacher = await prisma.teacher.findUnique({ where: { id: personnelId } });
        if (!teacher) throw new Error('Teacher not found');
        personnelName = teacher.name;
    } else {
        const user = await prisma.user.findUnique({ where: { id: personnelId } });
        if (!user) throw new Error('User not found');
        personnelName = user.name;
    }

    // Create EXPENSE transaction
    const transaction = await createTransaction({
        type: 'EXPENSE',
        amount: amount,
        category: 'Salaire',
        description: `Salaire ${personnelType === 'TEACHER' ? 'Prof' : 'Secrétaire'}: ${personnelName} (${month})`,
        date: date || new Date(),
    });

    // Keep the salary record in sync so it shows up as PAID in the salaries list
    const salaryPayment = await prisma.salaryPayment.upsert({
        where: { personnelId_month: { personnelId, month } },
        update: {
            status: 'PAID',
            calculatedAmount: amount,
            paidAmount: amount,
            paymentDate: date || new Date(),
        },
        create: {
            personnelId,
            personnelType,
            personnelName,
            salaryType: salaryType || 'FORFAIT',
            month,
            calculatedAmount: amount,
            paidAmount: amount,
            status: 'PAID',
            paymentDate: date || new Date(),
        },
    });

    return { transaction, salaryPayment };
};

interface GenerateSalaryEntry {
    personnelId: string;
    personnelType: 'TEACHER' | 'SECRETARY';
    personnelName: string;
    salaryType: string;
    calculatedAmount: number;
}

export const generateMonthlySalaries = async (month: string, entries: GenerateSalaryEntry[]) => {
    const existing = await prisma.salaryPayment.findMany({ where: { month } });
    const existingIds = new Set(existing.map(e => e.personnelId));

    const toCreate = entries.filter(e => !existingIds.has(e.personnelId));

    const created = await Promise.all(
        toCreate.map(e => prisma.salaryPayment.create({
            data: {
                personnelId: e.personnelId,
                personnelType: e.personnelType,
                personnelName: e.personnelName,
                salaryType: e.salaryType,
                month,
                calculatedAmount: e.calculatedAmount,
                paidAmount: 0,
                status: 'PENDING',
            },
        }))
    );

    return created;
};

export const listSalaryPayments = async (month?: string) => {
    return prisma.salaryPayment.findMany({
        where: month ? { month } : undefined,
        orderBy: { createdAt: 'desc' },
    });
};

export const paySalaryPayment = async (id: string) => {
    const payment = await prisma.salaryPayment.findUnique({ where: { id } });
    if (!payment) throw new Error('Salary payment not found');
    if (payment.status === 'PAID') throw new Error('Ce salaire est déjà payé');

    await createTransaction({
        type: 'EXPENSE',
        amount: payment.calculatedAmount,
        category: 'Salaire',
        description: `Salaire ${payment.personnelType === 'TEACHER' ? 'Prof' : 'Secrétaire'}: ${payment.personnelName} (${payment.month})`,
        date: new Date(),
    });

    return prisma.salaryPayment.update({
        where: { id },
        data: {
            status: 'PAID',
            paidAmount: payment.calculatedAmount,
            paymentDate: new Date(),
        },
    });
};

export const deleteSalaryPayment = async (id: string) => {
    await prisma.salaryPayment.delete({ where: { id } });
    return { message: 'Salary payment deleted successfully' };
};
