import express, { Application } from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { errorMiddleware } from './middlewares/error.middleware';
import { env } from './config/env';
import { apiHeaders, hideSecrets, jsonBody, pagePolicy, securityHeaders } from './middlewares/security.middleware';

// Import routes
import authRoutes from './auth/auth.routes';
import usersRoutes from './modules/users/users.routes';
import studentsRoutes from './modules/students/students.routes';
import inscriptionsRoutes from './modules/inscriptions/inscriptions.routes';
import paymentsRoutes from './modules/payments/payments.routes';
import attendanceRoutes from './modules/attendance/attendance.routes';
import settingsRoutes from './modules/settings/settings.routes';
import formationsRoutes from './modules/formations/formations.routes';
import documentsRoutes from './modules/documents/documents.routes';
import pricingRoutes from './modules/pricing/pricing.routes';
import groupsRoutes from './modules/groups/groups.routes';
import teachersRoutes from './modules/teachers/teachers.routes';
import transactionsRoutes from './modules/transactions/transactions.routes';
import tuitionsRoutes from './modules/tuitions/tuitions.routes';
import roomsRoutes from './modules/rooms/rooms.routes';
import { profileLinksRouter, publicProfilesRouter } from './modules/profiles/profiles.routes';
import cardsRoutes from './modules/cards/cards.routes';
import { teacherSpaceRouter, teacherAccessRouter } from './modules/teacher-space/teacher-space.routes';
import announcementsRoutes from './modules/learning/announcements.routes';
import photosRoutes from './modules/photos/photos.routes';
import teacherAttendanceRoutes from './modules/teacher-attendance/teacher-attendance.routes';
import certificatesRoutes from './modules/certificates/certificates.routes';
import accountsRoutes from './modules/users/accounts.routes';
import backupsRoutes from './modules/backups/backups.routes';
import { maintenanceLock } from './modules/backups/maintenance-lock';
import { holidayCalendarAdmin, centreFilesRouter } from './modules/documents/centre-documents';

const app: Application = express();

// Behind Coolify's reverse proxy (one hop) the visitor's address is in
// X-Forwarded-For. Without this every centre shares the proxy's address, and the
// login / sign-up / parents' page rate limits are counted for everybody together.
app.set('trust proxy', env.TRUST_PROXY);
app.disable('x-powered-by');
app.set('query parser', 'simple'); // ?a[b]=c stays text, never an object given to the database
app.set('json replacer', hideSecrets);

// ================= MIDDLEWARE =================
// FRONTEND_URL may hold several origins separated by commas.
const allowedOrigins = [
    ...env.FRONTEND_URL.split(',').map(o => o.trim().replace(/\/+$/, '')),
    'http://localhost:3000',
    'http://localhost:3001',
];
app.use(securityHeaders);
app.use(cors((req, callback) => {
    const origin = req.header('Origin');
    const host = req.header('X-Forwarded-Host') || req.header('Host');
    // Same-origin requests (the frontend is served by this server) are always allowed,
    // whatever domain the app is deployed on.
    let sameOrigin = false;
    try { sameOrigin = !!origin && new URL(origin).host === host; } catch { /* bad Origin */ }
    if (!origin || sameOrigin || allowedOrigins.includes(origin)) {
        callback(null, { origin: true });
    } else {
        console.warn(`CORS blocked origin: ${origin} (allowed: ${allowedOrigins.join(', ')})`);
        callback(null, { origin: false });
    }
}));
app.use(jsonBody);

// ================= HEALTH CHECK =================
app.get('/health', (_req, res) => {
    res.json({ success: true, message: 'Server is running' });
});

// ================= API ROUTES =================
app.use(maintenanceLock);
const apiRouter = express.Router();
apiRouter.use('/auth', authRoutes);
apiRouter.use('/users', usersRoutes);
apiRouter.use('/students', studentsRoutes);
apiRouter.use('/inscriptions', inscriptionsRoutes);
apiRouter.use('/payments', paymentsRoutes);
apiRouter.use('/attendance', attendanceRoutes);
apiRouter.use('/settings/holiday-calendar', holidayCalendarAdmin);
apiRouter.use('/settings', settingsRoutes);
apiRouter.use('/formations', formationsRoutes);
apiRouter.use('/documents', documentsRoutes);
apiRouter.use('/pricing', pricingRoutes);
apiRouter.use('/groups', groupsRoutes);
apiRouter.use('/teachers', teachersRoutes);
apiRouter.use('/transactions', transactionsRoutes);
apiRouter.use('/tuitions', tuitionsRoutes);
apiRouter.use('/rooms', roomsRoutes);
apiRouter.use('/profile-links', profileLinksRouter);
apiRouter.use('/public', publicProfilesRouter);
apiRouter.use('/cards', cardsRoutes);
apiRouter.use('/certificates', certificatesRoutes);
apiRouter.use('/teacher-space', teacherSpaceRouter);
apiRouter.use('/teacher-access', teacherAccessRouter);
apiRouter.use('/announcements', announcementsRoutes);
apiRouter.use('/photos', photosRoutes);
apiRouter.use('/teacher-attendance', teacherAttendanceRoutes);
apiRouter.use('/files', centreFilesRouter);
apiRouter.use('/accounts', accountsRoutes);
apiRouter.use('/backups', backupsRoutes);

app.use('/api', apiHeaders, apiRouter);
// An unknown API address is an error, not the home page
app.use('/api', (_req, res) => { res.status(404).json({ success: false, error: 'Not found' }); });
app.use('/auth', apiHeaders, authRoutes); // alias for legacy clients that call /auth/login

// also expose root-level API paths for expected frontend service calls
app.use('/users', apiHeaders, usersRoutes);
app.use('/students', apiHeaders, studentsRoutes);
app.use('/inscriptions', apiHeaders, inscriptionsRoutes);
app.use('/payments', apiHeaders, paymentsRoutes);
app.use('/attendance', apiHeaders, attendanceRoutes);
app.use('/settings', apiHeaders, settingsRoutes);
app.use('/formations', apiHeaders, formationsRoutes);
app.use('/documents', apiHeaders, documentsRoutes);
app.use('/pricing', apiHeaders, pricingRoutes);
app.use('/groups', apiHeaders, groupsRoutes);
app.use('/teachers', apiHeaders, teachersRoutes);
app.use('/transactions', apiHeaders, transactionsRoutes);
app.use('/tuitions', apiHeaders, tuitionsRoutes);
app.use('/rooms', apiHeaders, roomsRoutes);

// ================= FRONTEND STATIC =================
// path ديال build ديال frontend (Vite)
const frontendPath = path.join(__dirname, '..', 'frontend', 'dist');
// extensions: serve /admin/x from x.html (Next static export) instead of falling back to index.html
// redirect: false — "/admin" is both a page (admin.html) and a folder (admin/); without it
// express redirects to "/admin/" and the home page is served instead of the dashboard.
app.use(express.static(frontendPath, {
    extensions: ['html'], redirect: false,
    setHeaders: (res, file) => { if (file.endsWith('.html')) res.setHeader('Content-Security-Policy', pagePolicy(file)); },
}));

// أي route ماشي API → frontend (exact page "<path>.html" when it exists, else index.html)
app.get('*', (req, res) => {
    let asked = '/';
    try { asked = decodeURIComponent(req.path); } catch { /* malformed address: home page */ }
    const clean = path.normalize(asked).replace(/^([/\\])+|[/\\]+$/g, '');
    const pageFile = path.join(frontendPath, `${clean}.html`);
    if (clean && pageFile.startsWith(frontendPath + path.sep) && fs.existsSync(pageFile)) {
        res.setHeader('Content-Security-Policy', pagePolicy(pageFile));
        res.sendFile(pageFile);
        return;
    }
    const home = path.join(frontendPath, 'index.html');
    if (!fs.existsSync(home)) { res.status(404).end(); return; }
    res.setHeader('Content-Security-Policy', pagePolicy(home));
    res.sendFile(home);
});

// ================= ERROR HANDLING =================
app.use(errorMiddleware);

export default app;
