import prisma from '../../config/database';
import { newProfileToken } from '../../utils/token';
import { getPublicProfile } from '../settings/settings.service';
import { getStudentTuitionGrid } from '../tuitions/tuitions.service';

type WeekKey = 'week1' | 'week2' | 'week3' | 'week4' | 'week5';
const WEEKS: WeekKey[] = ['week1', 'week2', 'week3', 'week4', 'week5'];

export interface TimeSlot { day: string; startTime: string; endTime: string }

const slotsOf = (g: any): TimeSlot[] =>
    (Array.isArray(g.timeSlots) ? g.timeSlots : [])
        .filter((s: any) => s && s.day && s.startTime && s.endTime)
        .map((s: any) => ({ day: String(s.day), startTime: String(s.startTime), endTime: String(s.endTime) }));

const minutes = (t: string) => { const [h, m] = t.split(':').map(Number); return (h || 0) * 60 + (m || 0); };

const todayStr = () => new Date().toISOString().slice(0, 10);
const currentMonth = () => new Date().toISOString().slice(0, 7);

// Upcoming / current holidays from Paramètres (next 90 days)
const upcomingHolidays = (holidays: { label: string; start: string; end: string }[]) => {
    const today = todayStr();
    const limit = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);
    return (holidays || []).filter(h => h.end >= today && h.start <= limit);
};

// Number of the week (1..5) that has started in a month, for counting absences only on past weeks
const weeksElapsed = (month: string): number => {
    const now = currentMonth();
    if (month < now) return 5;
    if (month > now) return 0;
    return Math.min(5, Math.floor((new Date().getDate() - 1) / 7) + 1);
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

    // Monthly fees: academic-year grid (soutien subjects)
    let tuition: any[] = [];
    try {
        tuition = (await getStudentTuitionGrid(student.id)).map(r => ({
            month: r.month, subject: r.subjectLabel, amountDue: r.amountDue, amountPaid: r.amountPaid, status: r.status,
        }));
    } catch { tuition = []; }
    // Only months since the student joined (or since the first payment if entered later):
    // a child registered in December does not owe September-November.
    const paidMonths = tuition.filter(t => (t.amountPaid || 0) > 0).map(t => t.month).sort();
    const joined = student.createdAt.toISOString().slice(0, 7);
    const startMonth = paidMonths[0] && paidMonths[0] < joined ? paidMonths[0] : joined;
    tuition = tuition.filter(t => t.month >= startMonth);

    // Attendance from the groups' monthly sheets
    const sheets = groups.length
        ? await prisma.groupAttendance.findMany({ where: { groupId: { in: groups.map(g => g.id) } }, orderBy: { month: 'desc' } })
        : [];
    let present = 0, absent = 0;
    const attendance = sheets.map(sh => {
        const rec = ((sh.records || {}) as any)[student.id];
        if (!rec) return null;
        const elapsed = weeksElapsed(sh.month);
        const weeks = WEEKS.map((w, i) => {
            const s = rec[w] || {};
            const counted = i < elapsed;
            if (counted) { present += (s.s1 ? 1 : 0) + (s.s2 ? 1 : 0); absent += (s.s1 ? 0 : 1) + (s.s2 ? 0 : 1); }
            return { s1: !!s.s1, s2: !!s.s2, counted };
        });
        const g = groupInfo.find(x => x.id === sh.groupId);
        return { month: sh.month, group: g?.name || '', subject: g?.subject || '', weeks, observation: rec.observation || '' };
    }).filter(Boolean);

    const month = currentMonth();
    const unpaid = tuition.filter(t => t.status !== 'PAID' && t.month <= month);
    const reminders = {
        unpaid: unpaid.map(t => ({ month: t.month, subject: t.subject, remaining: Math.max(0, (t.amountDue || 0) - (t.amountPaid || 0)) })),
        totalDue: unpaid.reduce((s, t) => s + Math.max(0, (t.amountDue || 0) - (t.amountPaid || 0)), 0),
        holidays: upcomingHolidays((school as any).holidays || []),
    };

    return {
        school,
        student: {
            name: student.name,
            surname: student.surname === '.' ? '' : student.surname,
            schoolLevel: student.schoolLevel,
            currentSchool: student.currentSchool,
            photo: student.photo,
            parentName: student.parentName,
            since: student.createdAt,
            subjects: Object.keys((student.subjects || {}) as Record<string, number>),
        },
        groups: groupInfo,
        tuition,
        payments: student.payments.map(p => ({ date: p.date, amount: p.amount, method: p.method, note: (p.note || '').replace(/^\[recu:[^\]]*\]\s*/, '') })),
        inscriptions: student.inscriptions.map(i => ({ type: i.type, category: i.category, amount: i.amount, date: i.date })),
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
