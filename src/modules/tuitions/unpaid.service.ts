import prisma from '../../config/database';
import { notArchived } from '../../utils/archived';
import { sinceJoined, unpaidSummary } from '../profiles/profiles.service';
import { installmentRowsByStudent } from '../inscriptions/installments';
import { getAcademicMonths, labelForSubjectKey } from './tuitions.service';

// Every student who owes tuition or training installments up to the current month, largest debt first.
// Same rules as the parents' page and the reception scan (sinceJoined and
// unpaidSummary are shared), but read in a few queries for the whole centre.
export const listUnpaid = async () => {
    const months = getAcademicMonths();
    const [students, paidRows, catalog, groups, installments] = await Promise.all([
        prisma.student.findMany({ where: { active: true, ...notArchived } }),
        prisma.monthlyTuition.findMany({ where: { month: { in: months } } }),
        prisma.pricing.findMany({ where: { category: { in: ['SOUTIEN', 'COMMUNICATION'] }, active: true }, select: { subject: true, category: true } }),
        prisma.group.findMany({ select: { id: true, name: true, studentIds: true }, orderBy: { name: 'asc' } }),
        installmentRowsByStudent(),
    ]);
    const paid = new Map(paidRows.map(r => [`${r.studentId}::${r.subjectKey}::${r.month}`, r]));

    const out = [];
    for (const s of students) {
        const rows = Object.entries((s.subjects || {}) as Record<string, unknown>).flatMap(([key, price]) => {
            const subject = labelForSubjectKey(key, catalog);
            return months.map(month => {
                const p = paid.get(`${s.id}::${key}::${month}`);
                return { month, subject, amountDue: Number(price) || 0, amountPaid: p?.amountPaid ?? 0, status: p?.status ?? 'PENDING' };
            });
        });
        const { unpaid, totalDue } = unpaidSummary([...sinceJoined(rows, s.createdAt), ...(installments.get(s.id) || [])]);
        if (totalDue <= 0) continue;
        out.push({
            studentId: s.id,
            name: s.name,
            surname: s.surname === '.' ? '' : s.surname,
            schoolLevel: s.schoolLevel,
            parentName: s.parentName,
            phone: s.parentPhone || s.phone,
            groups: groups.filter(g => g.studentIds.includes(s.id)).map(g => ({ id: g.id, name: g.name })),
            lines: unpaid.filter(u => u.remaining > 0).map(({ month, subject, remaining, inscriptionId }) => ({ month, subject, remaining, inscriptionId }))
                .sort((a, b) => a.month.localeCompare(b.month)),
            totalDue,
            lastReminderAt: s.lastReminderAt,
        });
    }
    return out.sort((a, b) => b.totalDue - a.totalDue);
};

export const markReminded = async (studentId: string) => {
    const now = new Date();
    await prisma.student.update({ where: { id: studentId }, data: { lastReminderAt: now } });
    return { lastReminderAt: now };
};
