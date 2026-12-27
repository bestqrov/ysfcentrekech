import prisma from '../../config/database';
import { notArchived } from '../../utils/archived';
import { photoLinkOf } from '../../utils/photos';
import { newProfileToken } from '../../utils/token';
import { getPublicProfile } from '../settings/settings.service';
import { getStudentTuitionGrid } from '../tuitions/tuitions.service';
import { installmentRowsByStudent } from '../inscriptions/installments';
import { studentSessionCounts } from '../attendance/held-sessions';
import { studentLearning, getMaterialFile } from '../learning/learning.service';

type WeekKey = 'week1' | 'week2' | 'week3' | 'week4' | 'week5';
const WEEKS: WeekKey[] = ['week1', 'week2', 'week3', 'week4', 'week5'];

export interface TimeSlot { day: string; startTime: string; endTime: string }

const slotsOf = (g: any): TimeSlot[] =>
    (Array.isArray(g.timeSlots) ? g.timeSlots : [])
        .filter((s: any) => s && s.day && s.startTime && s.endTime)
        .map((s: any) => ({ day: String(s.day), startTime: String(s.startTime), endTime: String(s.endTime) }));

const minutes = (t: string) => { const [h, m] = t.split(':').map(Number); return (h || 0) * 60 + (m || 0); };

const todayStr = () => new Date().toISOString().slice(0, 10);

// All holidays not over yet (the rest of the school year), soonest first
export const upcomingHolidays = (holidays: { label: string; start: string; end: string; type?: string }[]) => {
    const today = todayStr();
    return (holidays || [])
        .filter(h => h.end >= today)
        .map(h => ({ ...h, type: h.type || 'SCHOOL' }))
        .sort((a, b) => a.start.localeCompare(b.start));
};


// Monthly fees of the academic year, only from the month the student joined
// (or the first payment if entered later): a child registered in December
// does not owe September-November. Trainings paid by installments follow.
export const studentTuition = async (studentId: string, createdAt: Date) => {
    let rows: { month: string; subject: string; amountDue: number; amountPaid: number; status: string }[] = [];
    try {
        rows = (await getStudentTuitionGrid(studentId)).map(r => ({
            month: r.month, subject: r.subjectLabel, amountDue: r.amountDue, amountPaid: r.amountPaid, status: r.status,
        }));
    } catch { rows = []; }
    const installments = (await installmentRowsByStudent([studentId])).get(studentId) || [];
    return [...sinceJoined(rows, createdAt), ...installments];
};

export const sinceJoined = <T extends { month: string; amountPaid: number }>(rows: T[], createdAt: Date): T[] => {
    const paidMonths = rows.filter(t => (t.amountPaid || 0) > 0).map(t => t.month).sort();
    const joined = createdAt.toISOString().slice(0, 7);
    const startMonth = paidMonths[0] && paidMonths[0] < joined ? paidMonths[0] : joined;
    return rows.filter(t => t.month >= startMonth);
};

// Unpaid amounts up to the current month
export const unpaidSummary = (tuition: { month: string; subject: string; amountDue: number; amountPaid: number; status: string; inscriptionId?: string }[]) => {
    const month = new Date().toISOString().slice(0, 7);
    const unpaid = tuition.filter(t => t.status !== 'PAID' && t.month <= month);
    return {
        unpaid: unpaid.map(t => ({ month: t.month, subject: t.subject, remaining: Math.max(0, (t.amountDue || 0) - (t.amountPaid || 0)), status: t.status, inscriptionId: t.inscriptionId })),
        totalDue: unpaid.reduce((s, t) => s + Math.max(0, (t.amountDue || 0) - (t.amountPaid || 0)), 0),
    };
};

// ---------- links (admin / secretary) ----------

export const ensureStudentToken = async (id: string, regenerate = false) => {
    const st = await prisma.student.findUnique({ where: { id }, select: { id: true, profileToken: true } });
    if (!st) throw new Error('Student not found');
    if (st.profileToken && !regenerate) return st.profileToken;
    const token = newProfileToken();
    await prisma.student.update({ where: { id }, data: { profileToken: token } });
    return token;
};

export const ensureTeacherToken = async (id: string, regenerate = false) => {
    const t = await prisma.teacher.findUnique({ where: { id }, select: { id: true, profileToken: true } });
    if (!t) throw new Error('Teacher not found');
    if (t.profileToken && !regenerate) return t.profileToken;
    const token = newProfileToken();
    await prisma.teacher.update({ where: { id }, data: { profileToken: token } });
    return token;
};

// ---------- public profiles ----------

export const getStudentProfile = async (token: string) => {
    if (!token || token.length < 16) return null;
    const student = await prisma.student.findFirst({
        where: { profileToken: token },
        include: {
            inscriptions: { orderBy: { date: 'desc' } },
            payments: { orderBy: { date: 'desc' } },
        },
    });
    if (!student) return null;

    const [school, groups] = await Promise.all([
        getPublicProfile(),
        prisma.group.findMany({
            where: { studentIds: { has: student.id } },
            include: { teacher: { select: { name: true } }, formation: { select: { name: true } } },
        }),
    ]);

    const groupInfo = groups.map(g => ({
        id: g.id,
        name: g.name,
        type: g.type,
        subject: g.type === 'FORMATION' ? g.formation?.name || g.name : g.subject || g.name,
        level: g.level,
        room: g.room,
        teacher: g.teacher?.name || null,
        whatsappUrl: g.whatsappUrl,
        timeSlots: slotsOf(g),
    }));

    const tuition = await studentTuition(student.id, student.createdAt);

    // Attendance from the groups' monthly sheets
    const sheets = groups.length
        ? await prisma.groupAttendance.findMany({ where: { groupId: { in: groups.map(g => g.id) } }, orderBy: { month: 'desc' } })
        : [];
    let present = 0, absent = 0;
    const attendance = sheets.map(sh => {
        const rec = ((sh.records || {}) as any)[student.id];
        if (!rec) return null;
        const counts = studentSessionCounts(sh.records, student.id);
        present += counts.present; absent += counts.absent;
        // 'counted' = the session took place (someone was marked); otherwise shown as "·"
        const weeks = WEEKS.map(w => {
            const s = rec[w] || {};
            return { s1: !!s.s1, s2: !!s.s2, counted: counts.held.has(`${w}.s1`) || counts.held.has(`${w}.s2`), held1: counts.held.has(`${w}.s1`), held2: counts.held.has(`${w}.s2`) };
        });
        const g = groupInfo.find(x => x.id === sh.groupId);
        return { month: sh.month, group: g?.name || '', subject: g?.subject || '', weeks, observation: rec.observation || '' };
    }).filter(Boolean);

    const reminders = {
        ...unpaidSummary(tuition),
        holidays: upcomingHolidays((school as any).holidays || []),
    };

    const learning = await studentLearning(student.id, groups.map(g => g.id));

    return {
        school,
        learning,
        student: {
            name: student.name,
            surname: student.surname === '.' ? '' : student.surname,
            schoolLevel: student.schoolLevel,
            currentSchool: student.currentSchool,
            schoolYear: (student as any).schoolYear,
            photo: photoLinkOf(student),
            parentName: student.parentName,
            since: student.createdAt,
            subjects: Object.keys((student.subjects || {}) as Record<string, number>),
        },
        groups: groupInfo,
        tuition,
        payments: student.payments.map(p => ({ date: p.date, amount: p.amount, method: p.method, note: (p.note || '').replace(/^\[recu:[^\]]*\]\s*/, '') })),
        inscriptions: student.inscriptions.map(i => ({ type: i.type, category: i.category, amount: i.amount, date: i.date, installments: i.installments || null })),
        attendance,
        stats: {
            attendanceRate: present + absent > 0 ? Math.round((present / (present + absent)) * 100) : null,
            presentSessions: present,
            paidMonths: new Set(tuition.filter(t => t.status === 'PAID').map(t => t.month)).size,
            groups: groupInfo.length,
            weeklyHours: Math.round(groupInfo.flatMap(g => g.timeSlots).reduce((s, t) => s + Math.max(0, minutes(t.endTime) - minutes(t.startTime)), 0) / 6) / 10,
        },
        reminders,
    };
};

export const getTeacherProfile = async (token: string) => {
    if (!token || token.length < 16) return null;
    const teacher = await prisma.teacher.findFirst({ where: { profileToken: token } });
    if (!teacher) return null;
    const [school, groups] = await Promise.all([
        getPublicProfile(),
        prisma.group.findMany({ where: { teacherId: teacher.id }, include: { formation: { select: { name: true } } } }),
    ]);
    const groupInfo = groups.map(g => ({
        id: g.id,
        name: g.name,
        type: g.type,
        subject: g.type === 'FORMATION' ? g.formation?.name || g.name : g.subject || g.name,
        level: g.level,
        room: g.room,
        whatsappUrl: g.whatsappUrl,
        students: g.studentIds.length,
        timeSlots: slotsOf(g),
    }));
    const weeklyMinutes = groupInfo.flatMap(g => g.timeSlots).reduce((s, t) => s + Math.max(0, minutes(t.endTime) - minutes(t.startTime)), 0);
    return {
        school,
        teacher: {
            name: teacher.name,
            picture: teacher.picture,
            specialties: teacher.specialties,
            levels: teacher.levels,
            status: teacher.status,
            since: teacher.createdAt,
        },
        groups: groupInfo,
        stats: {
            groups: groupInfo.length,
            students: groupInfo.reduce((s, g) => s + g.students, 0),
            weeklyHours: Math.round(weeklyMinutes / 6) / 10,
        },
        holidays: upcomingHolidays((school as any).holidays || []),
    };
};


// ---------- family (parents) ----------
const phoneKey = (p?: string | null) => {
    const d = String(p || '').replace(/\D/g, '');
    if (!d) return '';
    return d.startsWith('212') ? '0' + d.slice(3) : d; // 2126… and 06… are the same number
};

// One link per family: all students with the same parent phone share a token
export const ensureFamilyToken = async (studentId: string, regenerate = false) => {
    const st = await prisma.student.findUnique({ where: { id: studentId }, select: { id: true, parentPhone: true, phone: true, familyToken: true } });
    if (!st) throw new Error('Student not found');
    const key = phoneKey(st.parentPhone || st.phone);
    const siblings = key
        ? (await prisma.student.findMany({ where: { AND: [notArchived, { OR: [{ parentPhone: { not: null } }, { phone: { not: null } }] }] }, select: { id: true, parentPhone: true, phone: true, familyToken: true } }))
            .filter(s => phoneKey(s.parentPhone || s.phone) === key)
        : [st];
    const token = (!regenerate && siblings.find(s => s.familyToken)?.familyToken) || newProfileToken();
    await prisma.student.updateMany({ where: { id: { in: siblings.map(s => s.id) } }, data: { familyToken: token } });
    return { token, children: siblings.length };
};

export const getFamilyProfile = async (token: string) => {
    if (!token || token.length < 16) return null;
    const kids = await prisma.student.findMany({ where: { familyToken: token }, orderBy: { createdAt: 'asc' } });
    if (!kids.length) return null;
    const children = [];
    for (const k of kids) {
        const childToken = await ensureStudentToken(k.id);
        const p = await getStudentProfile(childToken);
        if (p) children.push({ token: childToken, ...p });
    }
    const school = children[0]?.school || (await getPublicProfile());
    // Notifications of all children, without duplicates
    const seen = new Set<string>();
    const announcements = children.flatMap(c => c.learning.announcements).filter(a => (seen.has(a.id) ? false : (seen.add(a.id), true)));
    return {
        school,
        parentName: kids.find(k => k.parentName)?.parentName || null,
        children,
        totalDue: children.reduce((s, c) => s + (c.reminders?.totalDue || 0), 0),
        announcements,
        holidays: children[0]?.reminders?.holidays || [],
    };
};

// Material file opened from a student / family link: only for the student's groups
export const getStudentMaterialFile = async (token: string, materialId: string) => {
    const st = await prisma.student.findFirst({ where: { profileToken: token }, select: { id: true } });
    if (!st) return null;
    const f = await getMaterialFile(materialId);
    if (!f) return null;
    const inGroup = await prisma.group.count({ where: { id: f.groupId, studentIds: { has: st.id } } });
    return inGroup ? f : null;
};
