import crypto from 'crypto';
import prisma from '../../config/database';
import { env } from '../../config/env';

// Teacher check-in: a teacher's presence at each scheduled session of his groups.
// Sources: reception scans his card (CARD), he scans the rotating QR shown at
// reception (QR), he marks a student present in class (AUTO), or the admin (MANUAL).

export const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
export const EARLY_MIN = 45;   // check-in accepted from 45 min before the start
export const GRACE_MIN = 5;    // up to 5 min after the start is on time
export const ABSENT_AFTER = 15; // no check-in 15 min after the start: absent

const toMin = (t: string) => { const [h, m] = String(t).split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const pad = (n: number) => String(n).padStart(2, '0');
// Local (server time zone) day, not UTC
export const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayName = (date: string) => { const [y, m, d] = date.split('-').map(Number); return DAYS[(new Date(y, m - 1, d).getDay() + 6) % 7]; };

type Slot = { day: string; startTime: string; endTime: string };
const slotsOf = (g: any): Slot[] => (Array.isArray(g.timeSlots) ? g.timeSlots : []).filter((s: any) => s?.day && s?.startTime && s?.endTime);
const subjectOf = (g: any) => (g.type === 'FORMATION' ? g.formation?.name || g.name : g.subject || g.name);

// Scheduled sessions of a day (all teachers, or one)
export const sessionsOn = async (date: string, teacherId?: string) => {
    const day = dayName(date);
    const groups = await prisma.group.findMany({
        where: { teacherId: teacherId ? teacherId : { not: null } },
        include: { teacher: { select: { id: true, name: true } }, formation: { select: { name: true } } },
    });
    return groups.flatMap(g => slotsOf(g).filter(s => s.day === day).map(s => ({
        teacherId: g.teacherId!, teacher: g.teacher?.name || '—', groupId: g.id, group: g.name, subject: subjectOf(g),
        room: (s as any).room || g.room || null, startTime: s.startTime, endTime: s.endTime,
    }))).sort((a, b) => toMin(a.startTime) - toMin(b.startTime) || a.teacher.localeCompare(b.teacher));
};

// Record the check-in for the session happening now (or starting within 45 min).
// The first check-in of a session is kept.
export const checkIn = async (teacherId: string, method: 'CARD' | 'QR' | 'AUTO' | 'MANUAL', byName?: string | null, now = new Date()) => {
    const date = localDate(now);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const sessions = await sessionsOn(date, teacherId);
    const current = sessions.find(s => nowMin >= toMin(s.startTime) - EARLY_MIN && nowMin <= toMin(s.endTime));
    if (!current) {
        const next = sessions.find(s => toMin(s.startTime) > nowMin) || null;
        return { recorded: false as const, session: null, next };
    }
    const late = Math.max(0, nowMin - toMin(current.startTime));
    const key = { teacherId, groupId: current.groupId, date, startTime: current.startTime };
    const existing = await prisma.teacherAttendance.findUnique({ where: { teacherId_groupId_date_startTime: key } });
    const row = existing || await prisma.teacherAttendance.create({
        data: { ...key, endTime: current.endTime, checkInAt: now, lateMinutes: late, method, byName: byName || null },
    });
    return { recorded: true as const, already: !!existing, session: current, lateMinutes: row.lateMinutes, checkInAt: row.checkInAt, method: row.method };
};

// Tracking starts with the centre's first check-in: sessions before it are not
// counted (otherwise the first report would show every past session as absent)
export const trackingSince = async (now = new Date()) =>
    (await prisma.teacherAttendance.findFirst({ orderBy: { date: 'asc' }, select: { date: true } }))?.date || localDate(now);

const statusOf = (s: { startTime: string; endTime: string }, row: any, date: string, now: Date, since?: string) => {
    if (row) return row.lateMinutes > GRACE_MIN ? 'LATE' : 'PRESENT';
    if (since && date < since) return 'UNTRACKED';
    const today = localDate(now);
    if (date > today) return 'UPCOMING';
    if (date < today) return 'ABSENT';
    const nowMin = now.getHours() * 60 + now.getMinutes();
    if (nowMin < toMin(s.startTime)) return 'UPCOMING';
    if (nowMin <= toMin(s.startTime) + ABSENT_AFTER) return 'WAITING'; // started, no check-in yet
    return 'ABSENT';
};

// Admin board for one day: every session with its teacher's status
export const dayBoard = async (date: string, now = new Date()) => {
    const [sessions, rows, since] = await Promise.all([sessionsOn(date), prisma.teacherAttendance.findMany({ where: { date } }), trackingSince(now)]);
    const find = (s: any) => rows.find(r => r.teacherId === s.teacherId && r.groupId === s.groupId && r.startTime === s.startTime);
    const items = sessions.map(s => {
        const row = find(s);
        return { ...s, status: statusOf(s, row, date, now, since), attendanceId: row?.id || null, checkInAt: row?.checkInAt || null, lateMinutes: row?.lateMinutes ?? null, method: row?.method || null, byName: row?.byName || null };
    });
    return { date, serverTime: now.toTimeString().slice(0, 5), trackingSince: since, items };
};

// Month report per teacher: scheduled / attended / late / absent / hours taught
export const monthReport = async (month: string, now = new Date(), teacherId?: string) => {
    const [y, m] = month.split('-').map(Number);
    const last = new Date(y, m, 0).getDate();
    const today = localDate(now);
    const groups = await prisma.group.findMany({ where: { teacherId: teacherId ? teacherId : { not: null } }, include: { teacher: { select: { id: true, name: true } }, formation: { select: { name: true } } } });
    const rows = await prisma.teacherAttendance.findMany({ where: { date: { gte: `${month}-01`, lte: `${month}-${pad(last)}` }, ...(teacherId ? { teacherId } : {}) } });
    const since = await trackingSince(now);
    const byTeacher = new Map<string, any>();
    const get = (id: string, name: string) => {
        if (!byTeacher.has(id)) byTeacher.set(id, { teacherId: id, teacher: name, scheduled: 0, attended: 0, late: 0, lateMinutes: 0, absent: 0, minutesTaught: 0, sessions: [] as any[] });
        return byTeacher.get(id);
    };
    for (let d = 1; d <= last; d++) {
        const date = `${month}-${pad(d)}`;
        if (date > today) break; // only days that have come
        const day = dayName(date);
        for (const g of groups) for (const s of slotsOf(g).filter(x => x.day === day)) {
            const t = get(g.teacherId!, g.teacher?.name || '—');
            const row = rows.find(r => r.teacherId === g.teacherId && r.groupId === g.id && r.date === date && r.startTime === s.startTime);
            const status = statusOf(s, row, date, now, since);
            if (status === 'UPCOMING' || status === 'WAITING' || status === 'UNTRACKED') continue; // not decided / before tracking
            t.scheduled++;
            if (row) {
                t.attended++;
                t.minutesTaught += Math.max(0, toMin(s.endTime) - toMin(s.startTime));
                if (row.lateMinutes > GRACE_MIN) { t.late++; t.lateMinutes += row.lateMinutes; }
            } else t.absent++;
            t.sessions.push({ date, group: g.name, subject: subjectOf(g), startTime: s.startTime, endTime: s.endTime, status, lateMinutes: row?.lateMinutes ?? null, method: row?.method || null });
        }
    }
    return { month, trackingSince: since, teachers: Array.from(byTeacher.values()).sort((a, b) => a.teacher.localeCompare(b.teacher)) };
};

// Hours to pay a teacher for a month: sessions he checked in to, plus — for days
// before the centre started using teacher check-in — the scheduled sessions that
// are over, holidays excluded.
export const taughtMinutes = async (month: string, teacherId: string, now = new Date()) => {
    const [y, m] = month.split('-').map(Number);
    const last = new Date(y, m, 0).getDate();
    const today = localDate(now);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const [groups, rows, first, settings] = await Promise.all([
        prisma.group.findMany({ where: { teacherId } }),
        prisma.teacherAttendance.findMany({ where: { teacherId, date: { gte: `${month}-01`, lte: `${month}-${pad(last)}` } } }),
        prisma.teacherAttendance.findFirst({ orderBy: { date: 'asc' }, select: { date: true } }),
        prisma.settings.findFirst({ select: { holidays: true } }),
    ]);
    const holidays = (Array.isArray(settings?.holidays) ? settings!.holidays : []) as { start: string; end: string }[];
    // Checked-in sessions count even if the timetable changed since
    const checkedIn = rows.reduce((sum, r) => sum + Math.max(0, toMin(r.endTime) - toMin(r.startTime)), 0);
    let scheduled = 0;
    for (let d = 1; d <= last; d++) {
        const date = `${month}-${pad(d)}`;
        if (date > today) break;
        if (first && date >= first.date) break; // tracked from here on
        if (holidays.some(h => h.start <= date && date <= (h.end || h.start))) continue;
        for (const g of groups) for (const s of slotsOf(g).filter(x => x.day === dayName(date))) {
            if (date === today && toMin(s.endTime) > nowMin) continue;
            scheduled += Math.max(0, toMin(s.endTime) - toMin(s.startTime));
        }
    }
    return { checkedIn, scheduled, total: checkedIn + scheduled };
};

// ---- Rotating QR shown at reception (changes every 30 s) ----
const WINDOW_MS = 30_000;
const qrToken = (centreId: string, w: number) =>
    crypto.createHmac('sha256', env.JWT_SECRET).update(`tq:${centreId}:${w}`).digest('base64url').slice(0, 16);
export const currentQr = (centreId: string, now = Date.now()) => {
    const w = Math.floor(now / WINDOW_MS);
    return { code: `YQ:${centreId}:${qrToken(centreId, w)}`, expiresIn: Math.ceil(((w + 1) * WINDOW_MS - now) / 1000) };
};
// Accepts the current code and the previous one (a scan just as it changes)
export const verifyQr = (raw: string, centreId: string, now = Date.now()) => {
    const [prefix, cid, token] = String(raw || '').trim().split(':');
    if (prefix !== 'YQ' || cid !== centreId || !token) return false;
    const w = Math.floor(now / WINDOW_MS);
    return [w, w - 1].some(x => qrToken(centreId, x) === token);
};
