import { Router, Response } from 'express';
import { authMiddleware, AuthRequest } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';
import { secretaryPermission } from '../../middlewares/permission.middleware';
import { sendSuccess, sendError } from '../../utils/response';
import prisma from '../../config/database';
import { currentQr, dayBoard, localDate, monthReport } from './teacher-attendance.service';

const router = Router();
router.use(authMiddleware);

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

// GET /teacher-attendance/qr -> rotating code for the reception screen (teachers scan it)
router.get('/qr', roleMiddleware('ADMIN', 'SECRETARY'), secretaryPermission('pointage'), (req: AuthRequest, res: Response) => {
    sendSuccess(res, currentQr(req.user!.centreId!));
});

router.use(roleMiddleware('ADMIN'));

// GET /teacher-attendance/day?date=YYYY-MM-DD -> sessions of the day with each teacher's status
router.get('/day', async (req: AuthRequest, res: Response) => {
    try {
        const date = DATE.test(String(req.query.date)) ? String(req.query.date) : localDate();
        sendSuccess(res, await dayBoard(date));
    } catch (e: any) { sendError(res, e.message, 'Failed', 500); }
});

// GET /teacher-attendance/month?month=YYYY-MM -> per teacher: scheduled, attended, late, absent, hours
router.get('/month', async (req: AuthRequest, res: Response) => {
    try {
        const month = MONTH.test(String(req.query.month)) ? String(req.query.month) : localDate().slice(0, 7);
        sendSuccess(res, await monthReport(month));
    } catch (e: any) { sendError(res, e.message, 'Failed', 500); }
});

// POST /teacher-attendance/manual { teacherId, groupId, date, startTime, endTime, checkInTime? }
router.post('/manual', async (req: AuthRequest, res: Response) => {
    try {
        const { teacherId, groupId, date, startTime, endTime } = req.body || {};
        const checkInTime = req.body?.checkInTime || startTime;
        if (!DATE.test(date) || !TIME.test(startTime) || !TIME.test(endTime) || !TIME.test(checkInTime)) { sendError(res, 'Date ou heure invalide', 'Validation error', 400); return; }
        const group = await prisma.group.findFirst({ where: { id: String(groupId), teacherId: String(teacherId) } });
        if (!group) { sendError(res, 'Groupe ou professeur invalide', 'Validation error', 400); return; }
        const [y, m, d] = date.split('-').map(Number);
        const [hh, mm] = checkInTime.split(':').map(Number);
        const checkInAt = new Date(y, m - 1, d, hh, mm);
        const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
        const lateMinutes = Math.max(0, toMin(checkInTime) - toMin(startTime));
        const key = { teacherId: group.teacherId!, groupId: group.id, date, startTime };
        const row = await prisma.teacherAttendance.upsert({
            where: { teacherId_groupId_date_startTime: key },
            create: { ...key, endTime, checkInAt, lateMinutes, method: 'MANUAL', byName: req.user?.name || null },
            update: { checkInAt, lateMinutes, method: 'MANUAL', byName: req.user?.name || null },
        });
        sendSuccess(res, row, 'Présence enregistrée');
    } catch (e: any) { sendError(res, e.message, 'Failed', 400); }
});

// DELETE /teacher-attendance/:id -> remove a check-in (marks the session absent again)
router.delete('/:id', async (req: AuthRequest, res: Response) => {
    try {
        await prisma.teacherAttendance.deleteMany({ where: { id: req.params.id } });
        sendSuccess(res, null, 'Supprimé');
    } catch (e: any) { sendError(res, e.message, 'Failed', 400); }
});

export default router;
