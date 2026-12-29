import prisma from '../../config/database';
import { runForCentre } from '../../config/tenant';

// At registration the form collects the registration fee + the first month of the
// chosen subjects in one payment ("Paiement à l'inscription"). The part above the fee
// is credited to the registration month, subject by subject, so that month is not
// shown as unpaid in Mensualités, at the reception scan and on the parents' page.
export const creditRegistrationMonth = async (
    db: any, // prisma client or transaction
    studentId: string,
    subjects: Record<string, number> | null | undefined,
    fee: number,
    amountPaid: number,
    date: Date,
) => {
    let remaining = (Number(amountPaid) || 0) - (Number(fee) || 0);
    if (!subjects || remaining <= 0) return 0;
    const month = date.toISOString().slice(0, 7);
    let credited = 0;
    for (const [key, price] of Object.entries(subjects)) {
        const due = Number(price) || 0;
        if (due <= 0 || remaining <= 0) continue;
        const exists = await db.monthlyTuition.findUnique({ where: { studentId_subjectKey_month: { studentId, subjectKey: key, month } } });
        if (exists) continue;
        const pay = Math.min(due, remaining);
        await db.monthlyTuition.create({
            data: {
                studentId,
                subjectKey: key,
                subjectLabel: key.replace(/_/g, ' ').toUpperCase(),
                month,
                amountDue: due,
                amountPaid: pay,
                status: pay >= due ? 'PAID' : 'PARTIAL',
                method: 'CASH',
                note: "Payé à l'inscription",
                paymentDate: date,
            },
        });
        remaining -= pay;
        credited += pay;
    }
    return credited;
};

// One-time repair for students registered before the fix (idempotent: months that
// already have a tuition record are left untouched). Runs at server start.
export const repairRegistrationMonths = async () => {
    const payments = await prisma.payment.findMany({ where: { note: "Paiement à l'inscription" } });
    let repaired = 0;
    for (const p of payments) {
        if (!p.centreId) continue;
        // Run inside the payment's centre so new tuition rows get its centreId
        const credited = await runForCentre(p.centreId, async () => {
            const student = await prisma.student.findUnique({
                where: { id: p.studentId },
                include: { inscriptions: { where: { type: { in: ['SOUTIEN', 'MIXTE'] } }, orderBy: { date: 'asc' }, take: 1 } },
            });
            if (!student) return 0;
            // Already credited. Without this, a subject added to the dossier later would be
            // marked as paid for the registration month at the next server start.
            if (await prisma.monthlyTuition.count({ where: { studentId: student.id, month: p.date.toISOString().slice(0, 7) } })) return 0;
            const fee = student.inscriptions[0]?.amount || 0;
            return creditRegistrationMonth(prisma, student.id, student.subjects as any, fee, p.amount, p.date);
        });
        if (credited > 0) repaired++;
    }
    if (repaired) console.log(`🔧 Registration month credited for ${repaired} student(s)`);
};
