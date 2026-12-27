import prisma from '../../config/database';
import { createPayment } from '../payments/payments.service';

export const normalizeSubjectKey = (label: string): string =>
    label
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/\s+/g, '_');

export const getAcademicMonths = (academicYear?: string): string[] => {
    let startYear: number;
    if (academicYear && /^\d{4}-\d{4}$/.test(academicYear)) {
        startYear = parseInt(academicYear.split('-')[0], 10);
    } else {
        const now = new Date();
        // If we're in Jan-Aug, the academic year started the previous September.
        startYear = now.getMonth() < 8 ? now.getFullYear() - 1 : now.getFullYear();
    }

    const months: string[] = [];
    // September (month index 8) of startYear through June (month index 5) of startYear+1
    for (let i = 0; i < 10; i++) {
        const monthIndex = (8 + i) % 12; // 8=Sep ... 11=Dec, 0=Jan ... 5=Jun
        const year = monthIndex >= 8 ? startYear : startYear + 1;
        months.push(`${year}-${String(monthIndex + 1).padStart(2, '0')}`);
    }
    return months;
};

// The Group.subject field is free text typed by whoever created the group
// (e.g. "Mathématiques"), while Student.subjects keys come from the Pricing
// catalog label used at inscription (e.g. "Maths" -> "maths"). Those don't
// always match as strings, so for a group-driven lookup we don't trust the
// group's own label blindly: if the student is enrolled in exactly one
// subject, that's almost certainly the one this group is for, regardless of
// how the group's free-text label was spelled. This is a best-effort guess,
// not a certainty — it stays wrong if a student's single configured subject
// genuinely differs from the group they were placed in (e.g. added to a
// group before their billing subject was set up), so the caller must surface
// `viaGuess` to staff rather than trusting it silently.
const resolveSubjectForStudent = (
    student: any,
    groupSubjectKey: string,
    communication = false
): { subjectKey: string; amountDue: number; viaGuess: boolean } | null => {
    const subjects = (student.subjects || {}) as Record<string, number>;
    if (subjects[groupSubjectKey] !== undefined) {
        return { subjectKey: groupSubjectKey, amountDue: Number(subjects[groupSubjectKey]) || 0, viaGuess: false };
    }
    // Guess only among the subjects of the same department
    const keys = Object.keys(subjects).filter((k) => k.startsWith('com_') === communication);
    if (keys.length === 1) {
        return { subjectKey: keys[0], amountDue: Number(subjects[keys[0]]) || 0, viaGuess: true };
    }
    return null;
};

const findCatalogPrice = (
    candidates: { level: string; subject: string; price: number }[],
    level: string,
    subjectLabel: string
): number | null => {
    // Compare case/accent-insensitively (e.g. Student.schoolLevel "LYCEE" vs
    // Pricing.level "Lycée") instead of relying on exact string equality.
    const normalizedLevel = normalizeSubjectKey(level);
    const normalizedSubject = normalizeSubjectKey(subjectLabel);
    const pricing = candidates.find(
        (p) => normalizeSubjectKey(p.level) === normalizedLevel && normalizeSubjectKey(p.subject) === normalizedSubject
    );
    return pricing ? pricing.price : null;
};

const resolveAmountDue = async (student: any, subjectKey: string, subjectLabel: string): Promise<number> => {
    const subjects = (student.subjects || {}) as Record<string, number>;
    if (subjects[subjectKey] !== undefined) return Number(subjects[subjectKey]) || 0;

    if (student.schoolLevel) {
        const candidates = await prisma.pricing.findMany({
            where: { category: subjectKey.startsWith('com_') ? 'COMMUNICATION' : 'SOUTIEN', active: true },
            orderBy: { createdAt: 'asc' },
        });
        const price = findCatalogPrice(candidates, student.schoolLevel, subjectLabel.replace(/^Communication · /, ''));
        if (price !== null) return price;
    }

    return 0;
};

interface TuitionRow {
    studentId: string;
    student: { id: string; name: string; surname: string };
    groupId?: string | null;
    subjectKey: string;
    subjectLabel: string;
    month: string;
    amountDue: number;
    amountPaid: number;
    status: 'PENDING' | 'PARTIAL' | 'PAID';
    // True when the subject/price shown was guessed from the student's own
    // single configured subject because it didn't match the group's own
    // subject label — staff should double-check before paying (see
    // resolveSubjectForStudent).
    subjectMismatch?: boolean;
}

const toRow = (
    student: any,
    subjectKey: string,
    subjectLabel: string,
    month: string,
    groupId: string | null,
    amountDue: number,
    existing: { amountPaid: number; status: 'PENDING' | 'PARTIAL' | 'PAID' } | undefined,
    subjectMismatch = false
): TuitionRow => ({
    studentId: student.id,
    student: { id: student.id, name: student.name, surname: student.surname },
    groupId,
    subjectKey,
    subjectLabel,
    month,
    amountDue,
    amountPaid: existing?.amountPaid ?? 0,
    status: existing?.status ?? 'PENDING',
    subjectMismatch,
});

export const getGroupTuitionStatus = async (groupId: string, month: string): Promise<TuitionRow[]> => {
    const group = await prisma.group.findUnique({
        where: { id: groupId },
        include: { students: true },
    });
    if (!group) throw new Error('Group not found');
    if (!group.subject) throw new Error('Group has no subject configured');

    // Communication groups bill the student's Communication subject (com_ key)
    const isCom = (group as any).type === 'COMMUNICATION';
    const subjectLabel = isCom ? `Communication · ${group.subject}` : group.subject;
    const groupSubjectKey = isCom ? `com_${normalizeSubjectKey(group.subject)}` : normalizeSubjectKey(group.subject);

    // Each student may end up keyed under a different subjectKey than the
    // group's own label (see resolveSubjectForStudent), so look up existing
    // records per student rather than by a single shared key.
    const existingRows = await prisma.monthlyTuition.findMany({
        where: {
            month,
            studentId: { in: group.students.map((s) => s.id) },
        },
    });

    // Fetched once and reused for every student that needs the catalog
    // fallback, instead of one query per student.
    const pricingCandidates = await prisma.pricing.findMany({
        where: { category: isCom ? 'COMMUNICATION' : 'SOUTIEN', active: true },
        orderBy: { createdAt: 'asc' },
    });

    const rows: TuitionRow[] = [];
    for (const student of group.students) {
        const resolved = resolveSubjectForStudent(student, groupSubjectKey, isCom);
        const subjectKey = resolved?.subjectKey ?? groupSubjectKey;
        let amountDue: number;
        if (resolved) {
            amountDue = resolved.amountDue;
        } else {
            amountDue = student.schoolLevel ? findCatalogPrice(pricingCandidates, student.schoolLevel, group.subject) ?? 0 : 0;
        }
        const existing = existingRows.find((r) => r.studentId === student.id && r.subjectKey === subjectKey);
        rows.push(toRow(student, subjectKey, subjectLabel, month, groupId, amountDue, existing, resolved?.viaGuess ?? false));
    }
    return rows;
};

// Student.subjects only stores { [key]: price }, no display label — recover
// a human-readable label from the Pricing catalog (whose subject strings are
// what these keys were normalized from at inscription time), falling back to
// a title-cased version of the key itself if no catalog entry matches.
export const labelForSubjectKey = (key: string, catalog: { subject: string; category?: string }[]): string => {
    // Communication subjects: "com_anglais" -> "Communication · Anglais"
    if (key.startsWith('com_')) {
        const base = key.slice(4);
        const com = catalog.find((p) => p.category === 'COMMUNICATION' && normalizeSubjectKey(p.subject) === base);
        const name = com ? com.subject : base.split('_').filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        return `Communication · ${name}`;
    }
    const match = catalog.find((p) => (!p.category || p.category === 'SOUTIEN') && normalizeSubjectKey(p.subject) === key);
    if (match) return match.subject;
    return key
        .split('_')
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
};

export const getStudentTuitionGrid = async (studentId: string, academicYear?: string): Promise<TuitionRow[]> => {
    const student = await prisma.student.findUnique({ where: { id: studentId } });
    if (!student) throw new Error('Student not found');

    const subjects = (student.subjects || {}) as Record<string, number>;
    const subjectKeys = Object.keys(subjects);
    if (subjectKeys.length === 0) return [];

    const months = getAcademicMonths(academicYear);

    const [existingRows, pricingCandidates] = await Promise.all([
        prisma.monthlyTuition.findMany({
            where: { studentId, subjectKey: { in: subjectKeys }, month: { in: months } },
        }),
        prisma.pricing.findMany({ where: { category: { in: ['SOUTIEN', 'COMMUNICATION'] }, active: true }, select: { subject: true, category: true } }),
    ]);
    const existingByKey = new Map(existingRows.map((r) => [`${r.subjectKey}::${r.month}`, r]));

    const rows: TuitionRow[] = [];
    for (const subjectKey of subjectKeys) {
        const amountDue = Number(subjects[subjectKey]) || 0;
        const subjectLabel = labelForSubjectKey(subjectKey, pricingCandidates);
        for (const month of months) {
            rows.push(
                toRow(student, subjectKey, subjectLabel, month, null, amountDue, existingByKey.get(`${subjectKey}::${month}`))
            );
        }
    }
    return rows;
};

interface MarkPaymentData {
    studentId: string;
    subjectKey: string;
    subjectLabel: string;
    groupId?: string | null;
    month: string;
    amountPaid: number;
    method: string;
    note?: string;
    receiptOf?: string; // payment already on the same receipt: share its number
}

export const markTuitionPayment = async (data: MarkPaymentData) => {
    const { studentId, subjectKey, subjectLabel, groupId, month, amountPaid, method, note } = data;

    const student = await prisma.student.findUnique({ where: { id: studentId } });
    if (!student) throw new Error('Student not found');

    const amountDue = await resolveAmountDue(student, subjectKey, subjectLabel);

    const existing = await prisma.monthlyTuition.findUnique({
        where: { studentId_subjectKey_month: { studentId, subjectKey, month } },
    });

    const previousPaid = existing?.amountPaid ?? 0;
    const delta = amountPaid - previousPaid;
    if (delta <= 0) {
        throw new Error('Le nouveau montant doit être supérieur au montant déjà payé');
    }

    // Record the money received FIRST. If this throws, nothing else has
    // changed yet, so the caller can safely retry with the same amount —
    // no stuck state where MonthlyTuition looks paid but no Payment exists.
    const sameReceipt = data.receiptOf
        ? await prisma.payment.findUnique({ where: { id: data.receiptOf }, select: { studentId: true, receiptRef: true } })
        : null;
    const payment = await createPayment({
        studentId,
        amount: delta,
        method,
        receiptRef: sameReceipt?.studentId === studentId ? sameReceipt.receiptRef : null,
        note: `Mensualité ${subjectLabel} - ${month}${note ? ` (${note})` : ''}`,
    });

    const receipt = { paymentId: payment.id, receiptRef: payment.receiptRef };

    // Apply the collected delta as an atomic increment (not a snapshot
    // overwrite) so concurrent marks add up correctly instead of one
    // clobbering the other's amountPaid.
    const record = existing
        ? await prisma.monthlyTuition.update({
              where: { studentId_subjectKey_month: { studentId, subjectKey, month } },
              data: {
                  amountPaid: { increment: delta },
                  method,
                  note,
                  paymentDate: new Date(),
              },
          })
        : await prisma.monthlyTuition.create({
              data: {
                  studentId,
                  subjectKey,
                  subjectLabel,
                  groupId: groupId || null,
                  month,
                  amountDue,
                  amountPaid,
                  status: 'PENDING',
                  method,
                  note,
                  paymentDate: new Date(),
              },
          });

    const finalStatus = record.amountPaid >= amountDue && amountDue > 0 ? 'PAID' : record.amountPaid > 0 ? 'PARTIAL' : 'PENDING';
    if (finalStatus !== record.status) {
        const updated = await prisma.monthlyTuition.update({
            where: { id: record.id },
            data: { status: finalStatus },
        });
        return { ...updated, ...receipt };
    }
    return { ...record, ...receipt };
};

interface TuitionHistoryEntry {
    id: string;
    studentId: string;
    studentName: string;
    groups: { id: string; name: string }[];
    subjectLabel: string;
    month: string;
    amountPaid: number;
    method: string | null;
    paymentDate: Date | null;
}

export const getTuitionHistory = async (filters: { month?: string; groupId?: string }): Promise<TuitionHistoryEntry[]> => {
    const { month, groupId } = filters;

    const records = await prisma.monthlyTuition.findMany({
        where: {
            amountPaid: { gt: 0 },
            ...(month ? { month } : {}),
        },
        orderBy: { paymentDate: 'desc' },
    });
    if (records.length === 0) return [];

    // MonthlyTuition.groupId is only set when a payment was recorded through
    // the "Par Groupe" view — most payments go through the student-search
    // flow and store groupId: null. So group membership for filtering/display
    // is looked up from the student's current groups instead of that field.
    const studentIds = Array.from(new Set(records.map((r) => r.studentId)));
    const students = await prisma.student.findMany({
        where: { id: { in: studentIds } },
        include: { groups: { select: { id: true, name: true } } },
    });
    const studentById = new Map(students.map((s) => [s.id, s]));

    const entries: TuitionHistoryEntry[] = records
        .map((r) => {
            const student = studentById.get(r.studentId);
            return {
                id: r.id,
                studentId: r.studentId,
                studentName: student ? `${student.name} ${student.surname}` : 'Élève supprimé',
                groups: student?.groups ?? [],
                subjectLabel: r.subjectLabel,
                month: r.month,
                amountPaid: r.amountPaid,
                method: r.method,
                paymentDate: r.paymentDate,
            };
        })
        .filter((entry) => !groupId || entry.groups.some((g) => g.id === groupId));

    return entries;
};
