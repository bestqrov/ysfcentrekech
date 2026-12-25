import { Router, Response } from 'express';
import { getPublicProfile } from '../settings/settings.service';
import { upcomingHolidays } from '../profiles/profiles.service';
import { checkIn, verifyQr, monthReport, localDate } from '../teacher-attendance/teacher-attendance.service';
import { effectiveTeacherPermissions, sanitizeTeacherPermissions, TeacherPermission } from '../../utils/teacherPermissions';
import { studentSessionCounts } from '../attendance/held-sessions';
import { photoLinkOf } from '../../utils/photos';
import prisma from '../../config/database';
import { authMiddleware, AuthRequest, forgetUser } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';
import { sendSuccess, sendError } from '../../utils/response';
import { hashPassword } from '../../utils/bcrypt';
import { scanCard, findCurrentSession, markPresent } from '../cards/scan.service';
import {
    listMaterials, createMaterial, getMaterialFile, listExams, createExam, saveGrades,
    listRemarks, createRemark, listAnnouncements, teacherSalary, examAverage,
} from '../learning/learning.service';

// ===================== Teacher space (role TEACHER) =====================
export const teacherSpaceRouter = Router();
teacherSpaceRouter.use(authMiddleware);
teacherSpaceRouter.use(roleMiddleware('TEACHER'));

// Sections the admin opened for this teacher (read on each request, so a change
// applies right away). Routes of a closed section answer 403.
const permissionsOf = async (userId: string) =>
    effectiveTeacherPermissions((await prisma.user.findUnique({ where: { id: userId }, select: { permissions: true } }))?.permissions);
const SECTION_OF_PATH: [RegExp, TeacherPermission][] = [
    [/^\/(scan|mark)\b/, 'presence'],
    [/^\/students\b/, 'eleves'],
    [/^\/materials\b/, 'cours'],
    [/^\/exams\b/, 'controles'],
    [/^\/remarks\b/, 'remarques'],
];
teacherSpaceRouter.use(async (req: AuthRequest, res: Response, next) => {
    const section = SECTION_OF_PATH.find(([re]) => re.test(req.path))?.[1];
    if (!section) { next(); return; }
    try {
        if ((await permissionsOf(req.user!.id)).includes(section)) { next(); return; }
        sendError(res, "Cette section n'est pas ouverte pour votre compte", 'Forbidden', 403);
    } catch (e: any) { sendError(res, e.message, 'Failed', 500); }
});

const teacherOf = async (req: AuthRequest) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { teacherId: true } });
    if (!user?.teacherId) throw Object.assign(new Error("Ce compte n'est lié à aucun professeur"), { status: 403 });
    const teacher = await prisma.teacher.findUnique({ where: { id: user.teacherId } });
    if (!teacher) throw Object.assign(new Error('Professeur introuvable'), { status: 403 });
    return teacher;
};

const fail = (res: Response, e: any, msg: string) => sendError(res, e.message, msg, e.status || 500);

// Present flags of the current session (this week) for a group
const sessionPresence = async (groupId: string, session: 's1' | 's2', now = new Date()) => {
    const month = now.toISOString().slice(0, 7);
    const week = `week${Math.min(5, Math.floor((now.getDate() - 1) / 7) + 1)}`;
    const sheet = await prisma.groupAttendance.findUnique({ where: { groupId_month: { groupId, month } } });
    const recs: any = sheet?.records || {};
    return (studentId: string) => !!recs[studentId]?.[week]?.[session];
};

// GET /teacher-space/me -> teacher, groups with students, current session with presence
teacherSpaceRouter.get('/me', async (req: AuthRequest, res: Response) => {
    try {
        const teacher = await teacherOf(req);
        const groups = await prisma.group.findMany({
            where: { teacherId: teacher.id },
            include: { students: { select: { id: true, name: true, surname: true, photoVersion: true } }, formation: { select: { name: true } } },
            orderBy: { name: 'asc' },
        });
        const current = findCurrentSession(groups);
        const isPresent = current ? await sessionPresence(current.group.id, current.session) : null;
        sendSuccess(res, {
            permissions: await permissionsOf(req.user!.id),
            teacher: { id: teacher.id, name: teacher.name, profileToken: teacher.profileToken },
            current: current ? {
                groupId: current.group.id,
                group: current.group.name,
                subject: current.group.type === 'FORMATION' ? current.group.formation?.name || current.group.name : current.group.subject || current.group.name,
                room: current.group.room,
                startTime: current.slot.startTime,
                endTime: current.slot.endTime,
            } : null,
            groups: groups.map(g => ({
                id: g.id,
                name: g.name,
                subject: g.type === 'FORMATION' ? g.formation?.name || g.name : g.subject || g.name,
                room: g.room,
                timeSlots: g.timeSlots || [],
                students: g.students.map(s => ({
                    id: s.id, name: s.name, surname: s.surname === '.' ? '' : s.surname, photo: photoLinkOf(s),
                    present: current && current.group.id === g.id && isPresent ? isPresent(s.id) : null,
                })),
            })),
        });
    } catch (e: any) { fail(res, e, 'Failed to load teacher space'); }
});

// POST /teacher-space/scan { code } -> marks presence in the teacher's current session
// (payment details are not shown to teachers)
teacherSpaceRouter.post('/scan', async (req: AuthRequest, res: Response) => {
    try {
        const teacher = await teacherOf(req);
        const groupIds = (await prisma.group.findMany({ where: { teacherId: teacher.id }, select: { id: true } })).map(g => g.id);
        const code = String(req.body?.code || '').trim();
        if (!code) { sendError(res, 'code is required', 'Validation error', 400); return; }
        const r = await scanCard(code, { source: 'CLASS', byUserId: req.user?.id, byName: teacher.name, onlyGroupIds: groupIds });
        if (!r.found) { sendError(res, 'Carte inconnue', 'Not found', 404); return; }
        const inMyGroups = await prisma.group.count({ where: { id: { in: groupIds }, studentIds: { has: r.student.id } } });
        // Marking a student present proves the teacher is in class
        if (r.attendanceMarked) await checkIn(teacher.id, 'AUTO', teacher.name).catch(() => null);
        sendSuccess(res, {
            student: { id: r.student.id, name: r.student.name, surname: r.student.surname, photo: r.student.photo },
            session: r.session,
            nextSession: r.nextSession,
            attendanceMarked: r.attendanceMarked,
            inMyGroups: inMyGroups > 0,
            alerts: r.alerts.filter(a => !/payer|inactif/i.test(a.text)),
        });
    } catch (e: any) { fail(res, e, 'Scan failed'); }
});

// POST /teacher-space/mark { groupId, studentId, present } -> manual presence for the current session
teacherSpaceRouter.post('/mark', async (req: AuthRequest, res: Response) => {
    try {
        const teacher = await teacherOf(req);
        const { groupId, studentId, present } = req.body || {};
        const group = await prisma.group.findFirst({ where: { id: String(groupId), teacherId: teacher.id } });
        if (!group || !group.studentIds.includes(String(studentId))) { sendError(res, 'Élève ou groupe invalide', 'Forbidden', 403); return; }
        const current = findCurrentSession([group]);
        if (!current) { sendError(res, "Pas de séance en cours pour ce groupe", 'No session', 400); return; }
        await markPresent(group.id, String(studentId), current.session, new Date(), !!present);
        if (present) await checkIn(teacher.id, 'AUTO', teacher.name).catch(() => null);
        sendSuccess(res, { present: !!present });
    } catch (e: any) { fail(res, e, 'Failed to mark presence'); }
});

// Groups of the teacher (id -> student ids), used for ownership checks
const myGroups = async (teacherId: string) =>
    prisma.group.findMany({ where: { teacherId }, select: { id: true, name: true, subject: true, studentIds: true } });
const ownGroup = async (teacherId: string, groupId: string) => {
    const g = await prisma.group.findFirst({ where: { id: String(groupId), teacherId } });
    if (!g) throw Object.assign(new Error('Groupe invalide'), { status: 403 });
    return g;
};

// GET /teacher-space/dashboard -> salary, notifications, counters
teacherSpaceRouter.get('/dashboard', async (req: AuthRequest, res: Response) => {
    try {
        const teacher = await teacherOf(req);
        const groups = await myGroups(teacher.id);
        const ids = groups.map(g => g.id);
        const perms = await permissionsOf(req.user!.id);
        const [salary, announcements, materials, exams, school] = await Promise.all([
            perms.includes('salaire') ? teacherSalary(teacher.id) : null,
            listAnnouncements('TEACHERS', ids),
            prisma.courseMaterial.count({ where: { groupId: { in: ids } } }),
            prisma.exam.count({ where: { groupId: { in: ids } } }),
            getPublicProfile(),
        ]);
        sendSuccess(res, {
            salary,
            announcements,
            holidays: upcomingHolidays(school.holidays || []),
            holidayCalendar: school.holidayCalendar || null,
            counts: { groups: groups.length, students: new Set(groups.flatMap(g => g.studentIds)).size, materials, exams },
        });
    } catch (e: any) { fail(res, e, 'Failed to load dashboard'); }
});

// ----- Teacher check-in (always available: it is an obligation, not an option) -----
// POST /teacher-space/check-in { code } -> code = rotating QR shown at reception
teacherSpaceRouter.post('/check-in', async (req: AuthRequest, res: Response) => {
    try {
        const teacher = await teacherOf(req);
        if (!verifyQr(String(req.body?.code || ''), req.user!.centreId!)) {
            sendError(res, 'QR invalide ou expiré : scannez le code affiché à la réception', 'Invalid code', 400); return;
        }
        sendSuccess(res, await checkIn(teacher.id, 'QR', teacher.name));
    } catch (e: any) { fail(res, e, 'Check-in failed'); }
});

// GET /teacher-space/my-attendance?month=YYYY-MM -> own sessions of the month with status
teacherSpaceRouter.get('/my-attendance', async (req: AuthRequest, res: Response) => {
    try {
        const teacher = await teacherOf(req);
        const month = /^\d{4}-\d{2}$/.test(String(req.query.month)) ? String(req.query.month) : localDate().slice(0, 7);
        const report = await monthReport(month, new Date(), teacher.id);
        sendSuccess(res, report.teachers[0] || { teacherId: teacher.id, teacher: teacher.name, scheduled: 0, attended: 0, late: 0, lateMinutes: 0, absent: 0, minutesTaught: 0, sessions: [] });
    } catch (e: any) { fail(res, e, 'Failed'); }
});

// ----- Mes élèves: absences (this month + last) and average per group -----
teacherSpaceRouter.get('/students', async (req: AuthRequest, res: Response) => {
    try {
        const teacher = await teacherOf(req);
        const contacts = (await permissionsOf(req.user!.id)).includes('contacts');
        const groups = await prisma.group.findMany({
            where: { teacherId: teacher.id },
            include: { students: { select: { id: true, name: true, surname: true, photoVersion: true, active: true, parentName: true, parentPhone: true, phone: true } }, formation: { select: { name: true } } },
            orderBy: { name: 'asc' },
        });
        const ids = groups.map(g => g.id);
        const now = new Date();
        const months = [now.toISOString().slice(0, 7), new Date(now.getFullYear(), now.getMonth() - 1, 15).toISOString().slice(0, 7)];
        const [sheets, exams] = await Promise.all([
            prisma.groupAttendance.findMany({ where: { groupId: { in: ids }, month: { in: months } } }),
            prisma.exam.findMany({ where: { groupId: { in: ids } }, select: { groupId: true, maxScore: true, grades: true } }),
        ]);
        sendSuccess(res, groups.map(g => ({
            id: g.id,
            name: g.name,
            subject: g.type === 'FORMATION' ? g.formation?.name || g.name : g.subject || g.name,
            students: g.students.map(st => {
                const counts = sheets.filter(sh => sh.groupId === g.id)
                    .map(sh => studentSessionCounts(sh.records, st.id))
                    .reduce((a, c) => ({ present: a.present + c.present, absent: a.absent + c.absent }), { present: 0, absent: 0 });
                const scores = exams.filter(e => e.groupId === g.id)
                    .map(e => ({ score: (e.grades as any)?.[st.id]?.score, max: e.maxScore }))
                    .filter(x => typeof x.score === 'number')
                    .map(x => (x.score / (x.max || 20)) * 20);
                return {
                    id: st.id,
                    name: st.name,
                    surname: st.surname === '.' ? '' : st.surname,
                    photo: photoLinkOf(st),
                    active: st.active,
                    present: counts.present,
                    absences: counts.absent,
                    average: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100 : null,
                    graded: scores.length,
                    ...(contacts ? { parentName: st.parentName, parentPhone: st.parentPhone || st.phone } : {}),
                };
            }),
        })));
    } catch (e: any) { fail(res, e, 'Failed to load students'); }
});

// ----- Course materials -----
teacherSpaceRouter.get('/materials', async (req: AuthRequest, res: Response) => {
    try {
        const teacher = await teacherOf(req);
        const ids = (await myGroups(teacher.id)).map(g => g.id);
        sendSuccess(res, await listMaterials(ids));
    } catch (e: any) { fail(res, e, 'Failed'); }
});
teacherSpaceRouter.post('/materials', async (req: AuthRequest, res: Response) => {
    try {
        const teacher = await teacherOf(req);
        await ownGroup(teacher.id, req.body?.groupId);
        sendSuccess(res, await createMaterial({ ...req.body, teacherId: teacher.id, authorName: teacher.name }), 'Cours ajouté', 201);
    } catch (e: any) { fail(res, { ...e, status: e.status || 400, message: e.message }, 'Failed to add material'); }
});
teacherSpaceRouter.delete('/materials/:id', async (req: AuthRequest, res: Response) => {
    try {
        const teacher = await teacherOf(req);
        const ids = (await myGroups(teacher.id)).map(g => g.id);
        await prisma.courseMaterial.deleteMany({ where: { id: req.params.id, groupId: { in: ids } } });
        sendSuccess(res, null, 'Supprimé');
    } catch (e: any) { fail(res, e, 'Failed'); }
});
teacherSpaceRouter.get('/materials/:id/file', async (req: AuthRequest, res: Response) => {
    try {
        const teacher = await teacherOf(req);
        const f = await getMaterialFile(req.params.id);
        const ids = (await myGroups(teacher.id)).map(g => g.id);
        if (!f || !ids.includes(f.groupId)) { sendError(res, 'Fichier introuvable', 'Not found', 404); return; }
        res.setHeader('Content-Type', f.mimeType);
        res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(f.fileName)}"`);
        res.send(f.buffer);
    } catch (e: any) { fail(res, e, 'Failed'); }
});

// ----- Contrôles -----
teacherSpaceRouter.get('/exams', async (req: AuthRequest, res: Response) => {
    try {
        const teacher = await teacherOf(req);
        const ids = (await myGroups(teacher.id)).map(g => g.id);
        sendSuccess(res, (await listExams(ids)).map(e => ({ ...e, average: examAverage(e) })));
    } catch (e: any) { fail(res, e, 'Failed'); }
});
teacherSpaceRouter.post('/exams', async (req: AuthRequest, res: Response) => {
    try {
        const teacher = await teacherOf(req);
        await ownGroup(teacher.id, req.body?.groupId);
        sendSuccess(res, await createExam({ ...req.body, teacherId: teacher.id }), 'Contrôle créé', 201);
    } catch (e: any) { fail(res, { ...e, status: e.status || 400, message: e.message }, 'Failed to create exam'); }
});
teacherSpaceRouter.put('/exams/:id/grades', async (req: AuthRequest, res: Response) => {
    try {
        const teacher = await teacherOf(req);
        const exam = await prisma.exam.findUnique({ where: { id: req.params.id } });
        if (!exam) { sendError(res, 'Contrôle introuvable', 'Not found', 404); return; }
        const g = await ownGroup(teacher.id, exam.groupId);
        const saved = await saveGrades(exam.id, g.studentIds, req.body?.grades);
        sendSuccess(res, { ...saved, average: examAverage(saved) }, 'Notes enregistrées');
    } catch (e: any) { fail(res, { ...e, status: e.status || 400, message: e.message }, 'Failed to save grades'); }
});
teacherSpaceRouter.delete('/exams/:id', async (req: AuthRequest, res: Response) => {
    try {
        const teacher = await teacherOf(req);
        const ids = (await myGroups(teacher.id)).map(g => g.id);
        await prisma.exam.deleteMany({ where: { id: req.params.id, groupId: { in: ids } } });
        sendSuccess(res, null, 'Supprimé');
    } catch (e: any) { fail(res, e, 'Failed'); }
});

// ----- Remarks -----
teacherSpaceRouter.get('/remarks', async (req: AuthRequest, res: Response) => {
    try {
        const teacher = await teacherOf(req);
        const ids = (await myGroups(teacher.id)).map(g => g.id);
        sendSuccess(res, await listRemarks({ groupIds: ids }));
    } catch (e: any) { fail(res, e, 'Failed'); }
});
teacherSpaceRouter.post('/remarks', async (req: AuthRequest, res: Response) => {
    try {
        const teacher = await teacherOf(req);
        const g = await ownGroup(teacher.id, req.body?.groupId);
        if (!g.studentIds.includes(String(req.body?.studentId))) { sendError(res, 'Élève hors du groupe', 'Forbidden', 403); return; }
        sendSuccess(res, await createRemark({ ...req.body, teacherId: teacher.id, authorName: teacher.name }), 'Remarque ajoutée', 201);
    } catch (e: any) { fail(res, { ...e, status: e.status || 400, message: e.message }, 'Failed to add remark'); }
});
teacherSpaceRouter.delete('/remarks/:id', async (req: AuthRequest, res: Response) => {
    try {
        const teacher = await teacherOf(req);
        await prisma.remark.deleteMany({ where: { id: req.params.id, teacherId: teacher.id } });
        sendSuccess(res, null, 'Supprimé');
    } catch (e: any) { fail(res, e, 'Failed'); }
});

// ===================== Admin: teacher logins =====================
export const teacherAccessRouter = Router();
teacherAccessRouter.use(authMiddleware);
teacherAccessRouter.use(roleMiddleware('ADMIN'));

// GET /teacher-access/:teacherId -> { email, permissions } | null
teacherAccessRouter.get('/:teacherId', async (req: AuthRequest, res: Response) => {
    try {
        const user = await prisma.user.findFirst({ where: { role: 'TEACHER', teacherId: req.params.teacherId }, select: { email: true, permissions: true } });
        sendSuccess(res, user ? { email: user.email, permissions: effectiveTeacherPermissions(user.permissions) } : null);
    } catch (e: any) { fail(res, e, 'Failed'); }
});

// PUT /teacher-access/:teacherId { email, password?, permissions? } -> create or update the login
teacherAccessRouter.put('/:teacherId', async (req: AuthRequest, res: Response) => {
    try {
        const teacher = await prisma.teacher.findUnique({ where: { id: req.params.teacherId } });
        if (!teacher) { sendError(res, 'Professeur introuvable', 'Not found', 404); return; }
        const email = String(req.body?.email || '').trim().toLowerCase();
        const password = String(req.body?.password || '');
        if (!/^\S+@\S+\.\S+$/.test(email)) { sendError(res, 'Email invalide', 'Validation error', 400); return; }
        const existing = await prisma.user.findFirst({ where: { role: 'TEACHER', teacherId: teacher.id } });
        const taken = await prisma.user.findUnique({ where: { email } });
        if (taken && taken.id !== existing?.id) { sendError(res, 'Cet email est déjà utilisé', 'Validation error', 400); return; }
        if (!existing && password.length < 6) { sendError(res, 'Mot de passe : 6 caractères minimum', 'Validation error', 400); return; }
        if (existing && password && password.length < 6) { sendError(res, 'Mot de passe : 6 caractères minimum', 'Validation error', 400); return; }
        const data: any = { email, name: teacher.name };
        if (password) { data.password = await hashPassword(password); data.passwordChangedAt = new Date(); }
        if (req.body?.permissions !== undefined) {
            try { data.permissions = sanitizeTeacherPermissions(req.body.permissions); }
            catch (err: any) { sendError(res, err.message, 'Validation error', 400); return; }
        }
        const user = existing
            ? await prisma.user.update({ where: { id: existing.id }, data })
            : await prisma.user.create({ data: { ...data, role: 'TEACHER', teacherId: teacher.id } });
        forgetUser(user.id);
        sendSuccess(res, { email: user.email, permissions: effectiveTeacherPermissions(user.permissions) }, existing ? 'Accès mis à jour' : 'Accès créé');
    } catch (e: any) { fail(res, e, 'Failed to save access'); }
});

// DELETE /teacher-access/:teacherId -> remove the login
teacherAccessRouter.delete('/:teacherId', async (req: AuthRequest, res: Response) => {
    try {
        await prisma.user.deleteMany({ where: { role: 'TEACHER', teacherId: req.params.teacherId } });
        sendSuccess(res, null, 'Accès supprimé');
    } catch (e: any) { fail(res, e, 'Failed'); }
});
