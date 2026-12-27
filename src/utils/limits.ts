import prisma from '../config/database';
import { notArchived } from './archived';
import { currentCentreId } from '../config/tenant';
import { getCentre, limitsOf, PLAN_LIMITS, LimitKind } from '../modules/centres/centres.service';

// Account limits of the current centre's plan (counts are scoped to the centre)
const currentLimits = async () => {
    const id = currentCentreId();
    const centre = id ? await getCentre(id) : null;
    return centre ? limitsOf(centre) : PLAN_LIMITS.PRO;
};

const LABELS: Record<LimitKind, string> = {
    ADMIN: 'administrateurs',
    SECRETARY: 'secrétaires',
    TEACHER: 'professeurs',
    STUDENT: 'élèves',
};

export class LimitError extends Error {
    isLimit = true;
}

const check = async (kind: LimitKind, used: number) => {
    const max = (await currentLimits())[kind];
    // Centres never see their plan or its limits: neutral message, the platform owner handles it
    if (used >= max) throw new LimitError(`Impossible d'ajouter de nouveaux ${LABELS[kind]} pour le moment. Contactez-nous.`);
};

export const assertUserRoleLimit = async (role: string) => {
    if (role !== 'ADMIN' && role !== 'SECRETARY') return;
    await check(role, await prisma.user.count({ where: { role } }));
};

export const assertTeacherLimit = async () => check('TEACHER', await prisma.teacher.count());

export const assertStudentLimit = async () => check('STUDENT', await prisma.student.count({ where: notArchived }));

// Room for `n` more students (bulk import): how many can still be added
export const studentRoom = async (): Promise<number> => {
    const max = (await currentLimits()).STUDENT;
    return Math.max(0, max - await prisma.student.count({ where: notArchived }));
};

// Current usage (for the future platform panel — not exposed to centres)
export const getUsage = async () => {
    const [limits, ADMIN, SECRETARY, TEACHER, STUDENT] = await Promise.all([
        currentLimits(),
        prisma.user.count({ where: { role: 'ADMIN' } }),
        prisma.user.count({ where: { role: 'SECRETARY' } }),
        prisma.teacher.count(),
        prisma.student.count({ where: notArchived }),
    ]);
    return {
        ADMIN: { used: ADMIN, max: limits.ADMIN },
        SECRETARY: { used: SECRETARY, max: limits.SECRETARY },
        TEACHER: { used: TEACHER, max: limits.TEACHER },
        STUDENT: { used: STUDENT, max: limits.STUDENT },
    };
};

// Error message for the response: the limit text when it is one, else the fallback
export const errorMessage = (error: any, fallback: string) => (error?.isLimit ? error.message : fallback);
