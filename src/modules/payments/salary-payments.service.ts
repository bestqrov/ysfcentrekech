import prisma from '../../config/database';
import { calculateSalaries } from './salary-calculation';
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

    if (!(Number(amount) > 0)) throw new Error('Montant invalide');
    const paidOn = date ? new Date(date) : new Date();
    const existing = await prisma.salaryPayment.findUnique({ where: { personnelId_month: { personnelId, month } } });

    // Correcting a salary already paid updates its expense instead of adding a second one
    const line = {
        amount: Number(amount),
        description: expenseLabel(personnelType, personnelName, month),
        date: paidOn,
    };
    const previous = existing?.status === 'PAID' ? await findExpense(existing) : null;
    const transaction = previous
        ? await prisma.transaction.update({ where: { id: previous.id }, data: line })
        : await createTransaction({ type: 'EXPENSE', category: 'Salaire', ...line });

    const paid = {
        status: 'PAID' as const,
        calculatedAmount: line.amount,
        paidAmount: line.amount,
        paymentDate: paidOn,
        transactionId: transaction.id,
    };
    const salaryPayment = await prisma.salaryPayment.upsert({
        where: { personnelId_month: { personnelId, month } },
        update: paid,
        create: { personnelId, personnelType, personnelName, salaryType: salaryType || 'FIXED', month, ...paid },
    });

    return { transaction, salaryPayment };
};

const expenseLabel = (type: string, name: string, month: string) => `Salaire ${type === 'TEACHER' ? 'Prof' : 'Secrétaire'}: ${name} (${month})`;

// The expense line of a paid salary (by its text for those paid before transactionId existed)
const findExpense = async (p: { transactionId: string | null; personnelType: string; personnelName: string; month: string; paidAmount: number }) =>
    p.transactionId
        ? prisma.transaction.findUnique({ where: { id: p.transactionId } })
        : prisma.transaction.findFirst({
            where: { type: 'EXPENSE', category: 'Salaire', amount: p.paidAmount, description: expenseLabel(p.personnelType, p.personnelName, p.month) },
            orderBy: { createdAt: 'desc' },
        });

// Creates the month's salaries and refreshes those not paid yet (hours and money
// collected keep changing until the end of the month). Paid ones are never touched.
export const generateMonthlySalaries = async (month: string) => {
    const [lines, existing] = await Promise.all([calculateSalaries(month), prisma.salaryPayment.findMany({ where: { month } })]);
    const byPerson = new Map(existing.map(e => [e.personnelId, e]));
    let created = 0, updated = 0;
    const skipped: { name: string; reason: string }[] = [];
    for (const l of lines) {
        const row = byPerson.get(l.personnelId);
        if (row && row.status !== 'PENDING') continue;
        if (l.amount === null) { skipped.push({ name: l.personnelName, reason: l.detail }); continue; }
        const data = { personnelName: l.personnelName, salaryType: l.salaryType, calculatedAmount: l.amount, notes: l.detail };
        if (row) { await prisma.salaryPayment.update({ where: { id: row.id }, data }); updated++; }
        else {
            await prisma.salaryPayment.create({ data: { ...data, personnelId: l.personnelId, personnelType: l.personnelType, month, paidAmount: 0, status: 'PENDING' } });
            created++;
        }
    }
    return { created, updated, skipped };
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

    const transaction = await createTransaction({
        type: 'EXPENSE',
        amount: payment.calculatedAmount,
        category: 'Salaire',
        description: expenseLabel(payment.personnelType, payment.personnelName, payment.month),
        date: new Date(),
    });

    return prisma.salaryPayment.update({
        where: { id },
        data: {
            status: 'PAID',
            paidAmount: payment.calculatedAmount,
            paymentDate: new Date(),
            transactionId: transaction.id,
        },
    });
};

export const deleteSalaryPayment = async (id: string) => {
    const payment = await prisma.salaryPayment.findUnique({ where: { id } });
    if (!payment) throw new Error('Salary payment not found');
    // Its expense goes with it, otherwise Transactions keeps counting it
    const expense = payment.status === 'PAID' ? await findExpense(payment) : null;
    if (expense) await prisma.transaction.deleteMany({ where: { id: expense.id } });
    await prisma.salaryPayment.delete({ where: { id } });
    return { message: 'Salary payment deleted successfully' };
};
