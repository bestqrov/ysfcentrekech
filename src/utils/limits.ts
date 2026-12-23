import prisma from '../config/database';

// Account limits of the school plan
export const LIMITS = {
    ADMIN: 3,
    SECRETARY: 3,
    TEACHER: 50,
    STUDENT: 1000,
} as const;

const LABELS: Record<keyof typeof LIMITS, string> = {
    ADMIN: 'administrateurs',
    SECRETARY: 'secrétaires',
    TEACHER: 'professeurs',
    STUDENT: 'élèves',
};

export class LimitError extends Error {
    isLimit = true;
}

const fail = (kind: keyof typeof LIMITS) => {
    throw new LimitError(`Limite atteinte : maximum ${LIMITS[kind]} ${LABELS[kind]}`);
};

export const assertUserRoleLimit = async (role: string) => {
    if (role !== 'ADMIN' && role !== 'SECRETARY') return;
    if ((await prisma.user.count({ where: { role } })) >= LIMITS[role]) fail(role);
};

export const assertTeacherLimit = async () => {
    if ((await prisma.teacher.count()) >= LIMITS.TEACHER) fail('TEACHER');
};

export const assertStudentLimit = async () => {
    if ((await prisma.student.count()) >= LIMITS.STUDENT) fail('STUDENT');
};

// Current usage, shown to the admin
export const getUsage = async () => {
    const [ADMIN, SECRETARY, TEACHER, STUDENT] = await Promise.all([
        prisma.user.count({ where: { role: 'ADMIN' } }),
        prisma.user.count({ where: { role: 'SECRETARY' } }),
        prisma.teacher.count(),
        prisma.student.count(),
    ]);
    return {
        ADMIN: { used: ADMIN, max: LIMITS.ADMIN },
        SECRETARY: { used: SECRETARY, max: LIMITS.SECRETARY },
        TEACHER: { used: TEACHER, max: LIMITS.TEACHER },
        STUDENT: { used: STUDENT, max: LIMITS.STUDENT },
    };
};

// Error message for the response: the limit text when it is one, else the fallback
export const errorMessage = (error: any, fallback: string) => (error?.isLimit ? error.message : fallback);
