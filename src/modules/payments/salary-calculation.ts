import prisma from '../../config/database';
import { normalizeSubjectKey } from '../tuitions/tuitions.service';
import { isInstallmentPlan, paymentsOf } from '../inscriptions/installments';
import { taughtMinutes } from '../teacher-attendance/teacher-attendance.service';

export interface SalaryLine {
    personnelId: string;
    personnelType: 'TEACHER' | 'SECRETARY';
    personnelName: string;
    salaryType: 'HOURLY' | 'FIXED' | 'PERCENTAGE';
    amount: number | null; // null: cannot be calculated, `detail` says why
    detail: string;        // how the amount was obtained
}

const round = (n: number) => Math.round(n * 100) / 100;
// The salaries page used to store monthly salaries as an hourly rate: an "hourly"
// rate this high is one of those, and must not be multiplied by the hours
const MAX_HOURLY_RATE = 1000;

// Money collected for the month in the teacher's groups: tuition of the group's
// subject, formations paid in full that month and installments received that month
const collectedFor = async (teacherId: string, month: string) => {
    const groups = await prisma.group.findMany({
        where: { teacherId },
        include: { students: { select: { id: true, subjects: true } }, formation: { select: { name: true } } },
    });
    const tuitionKeys = new Set<string>();     // student::subject, once even when in two of his groups
    const formationKeys = new Set<string>();   // student::formation
    for (const g of groups) for (const st of g.students) {
        if (g.type === 'FORMATION') { if (g.formation) formationKeys.add(`${st.id}::${g.formation.name}`); continue; }
        if (!g.subject) continue;
        const keys = Object.keys((st.subjects || {}) as object);
        const own = normalizeSubjectKey(g.subject);
        // Same rule as the Mensualités page: a single subject is the group's one
        // even when it is spelled differently
        tuitionKeys.add(`${st.id}::${!keys.includes(own) && keys.length === 1 ? keys[0] : own}`);
    }
    const ids = Array.from(new Set(groups.flatMap(g => g.students.map(s => s.id))));
    if (!ids.length) return 0;
    const [y, m] = month.split('-').map(Number);
    const from = new Date(y, m - 1, 1), before = new Date(y, m, 1);
    const [tuitions, inscriptions] = await Promise.all([
        prisma.monthlyTuition.findMany({ where: { month, studentId: { in: ids }, amountPaid: { gt: 0 } } }),
        formationKeys.size
            ? prisma.inscription.findMany({ where: { type: 'FORMATION', studentId: { in: ids }, date: { lt: before } } })
            : [],
    ]);
    const own = inscriptions.filter(i => formationKeys.has(`${i.studentId}::${i.category}`));
    const installments = (await paymentsOf(own.filter(isInstallmentPlan).map(i => i.id))).filter(p => p.date >= from && p.date < before);
    return tuitions.filter(t => tuitionKeys.has(`${t.studentId}::${t.subjectKey}`)).reduce((s, t) => s + t.amountPaid, 0)
        + own.filter(i => !isInstallmentPlan(i) && i.date >= from).reduce((s, i) => s + i.amount, 0)
        + installments.reduce((s, p) => s + p.amount, 0);
};

export const calculateTeacherSalaries = async (month: string): Promise<SalaryLine[]> => {
    const teachers = await prisma.teacher.findMany({ orderBy: { name: 'asc' } });
    return Promise.all(teachers.map(async (t): Promise<SalaryLine> => {
        const base = { personnelId: t.id, personnelType: 'TEACHER' as const, personnelName: t.name };
        const rate = t.hourlyRate || 0;
        if (t.paymentType === 'PERCENTAGE') {
            const pct = t.commission || 0;
            if (!pct) return { ...base, salaryType: 'PERCENTAGE', amount: null, detail: 'Pourcentage non défini' };
            const collected = await collectedFor(t.id, month);
            return { ...base, salaryType: 'PERCENTAGE', amount: round((collected * pct) / 100), detail: `${pct}% de ${round(collected)} MAD encaissés` };
        }
        if (t.paymentType === 'FIXED') {
            return { ...base, salaryType: 'FIXED', amount: rate || null, detail: rate ? 'Salaire mensuel fixe' : 'Salaire non défini' };
        }
        if (!rate) return { ...base, salaryType: 'HOURLY', amount: null, detail: 'Tarif horaire non défini' };
        if (rate >= MAX_HOURLY_RATE) {
            return { ...base, salaryType: 'HOURLY', amount: null, detail: `${rate} MAD par heure ? Si c'est un salaire mensuel, choisissez « Mensuel fixe »` };
        }
        const { checkedIn, scheduled, total } = await taughtMinutes(month, t.id);
        const source = scheduled ? (checkedIn ? 'pointage et emploi du temps' : 'emploi du temps') : 'pointage';
        return { ...base, salaryType: 'HOURLY', amount: round((total / 60) * rate), detail: `${round(total / 60)} h × ${rate} MAD (${source})` };
    }));
};

export const calculateSalaries = async (month: string): Promise<SalaryLine[]> => {
    const [teachers, secretaries] = await Promise.all([
        calculateTeacherSalaries(month),
        prisma.user.findMany({ where: { role: 'SECRETARY' }, select: { id: true, name: true, salary: true }, orderBy: { name: 'asc' } }),
    ]);
    return [...teachers, ...secretaries.map((s): SalaryLine => ({
        personnelId: s.id, personnelType: 'SECRETARY', personnelName: s.name, salaryType: 'FIXED',
        amount: s.salary || null, detail: s.salary ? 'Salaire mensuel fixe' : 'Salaire non défini',
    }))];
};
