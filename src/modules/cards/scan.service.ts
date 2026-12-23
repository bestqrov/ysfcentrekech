import prisma from '../../config/database';
import { photoLinkOf } from '../../utils/photos';
import { normalizeCardCode } from '../../utils/token';
import { studentTuition, unpaidSummary } from '../profiles/profiles.service';
import { studentSessionCounts } from '../attendance/held-sessions';

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const toMin = (t: string) => { const [h, m] = String(t).split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const EARLY_MIN = 45; // a card scanned up to 45 min before the start counts for the session

type Slot = { day: string; startTime: string; endTime: string };
const slotsOf = (g: any): Slot[] => (Array.isArray(g.timeSlots) ? g.timeSlots : []).filter((s: any) => s?.day && s?.startTime && s?.endTime);

// Session happening now (or starting soon) among the given groups
export const findCurrentSession = (groups: any[], now = new Date()) => {
    const today = DAYS[(now.getDay() + 6) % 7];
    const nowMin = now.getHours() * 60 + now.getMinutes();
    for (const g of groups) {
        const slots = slotsOf(g)
            .slice()
            .sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || toMin(a.startTime) - toMin(b.startTime));
        const idx = slots.findIndex(s => s.day === today && nowMin >= toMin(s.startTime) - EARLY_MIN && nowMin <= toMin(s.endTime));
        if (idx >= 0) {
            // The Présence sheet has 2 sessions per week: 1st weekly slot -> s1, others -> s2
            return { group: g, slot: slots[idx], session: (idx === 0 ? 's1' : 's2') as 's1' | 's2' };
        }
    }
    return null;
};

// Next session (after now) among the given groups, looking up to one week ahead
export const findNextSession = (groups: any[], now = new Date()) => {
    const todayIdx = (now.getDay() + 6) % 7;
    const nowMin = now.getHours() * 60 + now.getMinutes();
    let best: null | { group: any; slot: Slot; inMin: number } = null;
    for (const g of groups) {
        for (const s of slotsOf(g)) {
            const d = DAYS.indexOf(s.day);
            if (d < 0) continue;
            let inMin = ((d - todayIdx + 7) % 7) * 1440 + toMin(s.startTime) - nowMin;
            if (inMin <= 0) inMin += 7 * 1440;
            if (!best || inMin < best.inMin) best = { group: g, slot: s, inMin };
        }
    }
    return best;
};

// Mark the student present for this session in the group's monthly Présence sheet
export const markPresent = async (groupId: string, studentId: string, session: 's1' | 's2', now = new Date(), present = true) => {
    const month = now.toISOString().slice(0, 7);
    const week = `week${Math.min(5, Math.floor((now.getDate() - 1) / 7) + 1)}`;
    const empty = () => ({ s1: false, s2: false });
    const existing = await prisma.groupAttendance.findUnique({ where: { groupId_month: { groupId, month } } });
    const records: any = (existing?.records as any) || {};
    const rec = records[studentId] || { week1: empty(), week2: empty(), week3: empty(), week4: empty(), week5: empty(), observation: '' };
    rec[week] = { ...(rec[week] || empty()), [session]: present };
    records[studentId] = rec;
    await prisma.groupAttendance.upsert({
        where: { groupId_month: { groupId, month } },
        create: { groupId, month, records },
        update: { records },
    });
    return { month, week, session };
};

// Absent sessions in the last 2 months (sessions that actually took place only)
const recentAbsences = async (studentId: string, groupIds: string[]) => {
    if (!groupIds.length) return 0;
    const now = new Date();
    const months = [now.toISOString().slice(0, 7), new Date(now.getFullYear(), now.getMonth() - 1, 15).toISOString().slice(0, 7)];
    const sheets = await prisma.groupAttendance.findMany({ where: { groupId: { in: groupIds }, month: { in: months } } });
    return sheets.reduce((sum, sh) => sum + studentSessionCounts(sh.records, studentId).absent, 0);
};

export interface ScanOptions { source: 'ENTRY' | 'CLASS'; byUserId?: string; byName?: string; onlyGroupIds?: string[] }

export const scanCard = async (rawCode: string, opts: ScanOptions) => {
    const code = normalizeCardCode(rawCode);
    const student = await prisma.student.findFirst({ where: { cardCode: code } });
    if (!student) return { found: false as const, code };

    const now = new Date();
    const allGroups = await prisma.group.findMany({
        where: { studentIds: { has: student.id } },
        include: { teacher: { select: { name: true } }, formation: { select: { name: true } } },
    });
    // A teacher scanning in class only uses his own groups
    const groups = opts.onlyGroupIds ? allGroups.filter(g => opts.onlyGroupIds!.includes(g.id)) : allGroups;

    const tuition = await studentTuition(student.id, student.createdAt);
    const { unpaid, totalDue } = unpaidSummary(tuition);
    const payStatus = totalDue <= 0 ? 'PAID' : unpaid.some(u => u.status === 'PENDING') ? 'UNPAID' : 'PARTIAL';
    const unpaidMonths = Array.from(new Set(unpaid.map(u => u.month))).sort();

    const current = findCurrentSession(groups, now);
    const next = current ? null : findNextSession(groups, now);
    let attendance: null | { month: string; week: string; session: string } = null;
    if (current) attendance = await markPresent(current.group.id, student.id, current.session, now);

    const startOfDay = new Date(now); startOfDay.setHours(0, 0, 0, 0);
    const earlierToday = await prisma.scanLog.count({ where: { studentId: student.id, scannedAt: { gte: startOfDay } } });
    const absences = await recentAbsences(student.id, allGroups.map(g => g.id));

    const alerts: { level: 'danger' | 'warning' | 'info'; text: string }[] = [];
    if (totalDue > 0) alerts.push({ level: payStatus === 'UNPAID' ? 'danger' : 'warning', text: `Reste à payer : ${totalDue} DH (${unpaidMonths.length} mois)` });
    if (!student.active) alerts.push({ level: 'danger', text: 'Élève marqué inactif' });
    if (!allGroups.length) alerts.push({ level: 'warning', text: "N'est affecté à aucun groupe" });
    else if (!current) alerts.push({ level: 'info', text: opts.source === 'CLASS' ? "Pas de séance de votre groupe en ce moment" : "Pas de cours prévu maintenant" });
    if (absences >= 3) alerts.push({ level: 'warning', text: `${absences} absences ces 2 derniers mois` });
    if (earlierToday > 0) alerts.push({ level: 'info', text: `Déjà scanné ${earlierToday} fois aujourd'hui` });

    await prisma.scanLog.create({
        data: {
            studentId: student.id, byUserId: opts.byUserId, byName: opts.byName, source: opts.source,
            groupId: current?.group.id, payStatus, attendance: !!attendance,
        },
    });

    return {
        found: true as const,
        code,
        student: {
            id: student.id,
            name: student.name,
            surname: student.surname === '.' ? '' : student.surname,
            photo: photoLinkOf(student),
            schoolLevel: student.schoolLevel,
            parentPhone: student.parentPhone,
        },
        payStatus,
        totalDue,
        unpaidMonths,
        session: current ? {
            group: current.group.name,
            subject: current.group.type === 'FORMATION' ? current.group.formation?.name || current.group.name : current.group.subject || current.group.name,
            room: current.group.room,
            teacher: current.group.teacher?.name || null,
            startTime: current.slot.startTime,
            endTime: current.slot.endTime,
        } : null,
        nextSession: next ? {
            group: next.group.name,
            subject: next.group.type === 'FORMATION' ? next.group.formation?.name || next.group.name : next.group.subject || next.group.name,
            day: next.inMin < 1440 && next.slot.day === DAYS[(now.getDay() + 6) % 7] ? "Aujourd'hui" : next.slot.day,
            startTime: next.slot.startTime,
            endTime: next.slot.endTime,
        } : null,
        attendanceMarked: !!attendance,
        alerts,
        scannedAt: now,
    };
};

// Today's scans (most recent first) for the Pointage page
export const todayScans = async (limit = 50) => {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const logs = await prisma.scanLog.findMany({ where: { scannedAt: { gte: start } }, orderBy: { scannedAt: 'desc' }, take: limit });
    const students = await prisma.student.findMany({ where: { id: { in: Array.from(new Set(logs.map(l => l.studentId))) } }, select: { id: true, name: true, surname: true } });
    const byId = new Map(students.map(s => [s.id, s]));
    return logs.map(l => ({
        id: l.id, at: l.scannedAt, payStatus: l.payStatus, attendance: l.attendance, source: l.source, by: l.byName,
        student: byId.get(l.studentId) ? `${byId.get(l.studentId)!.name} ${byId.get(l.studentId)!.surname === '.' ? '' : byId.get(l.studentId)!.surname}`.trim() : '—',
    }));
};
