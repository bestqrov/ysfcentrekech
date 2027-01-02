import { safeMime } from '../../utils/files';
import prisma from '../../config/database';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MATERIAL_LIST_SELECT = {
    id: true, groupId: true, teacherId: true, authorName: true, title: true, description: true,
    kind: true, url: true, fileName: true, mimeType: true, fileSize: true, createdAt: true,
} as const;

const academicStart = (d = new Date()) => {
    const y = d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1;
    return `${y}-09`;
};

// ---------------- Course materials ----------------
export const listMaterials = (groupIds: string[]) =>
    prisma.courseMaterial.findMany({ where: { groupId: { in: groupIds } }, select: MATERIAL_LIST_SELECT, orderBy: { createdAt: 'desc' } });

export const createMaterial = async (data: {
    groupId: string; teacherId?: string | null; authorName?: string | null; title: string; description?: string;
    kind: string; url?: string; fileData?: string; fileName?: string; mimeType?: string;
}) => {
    const title = String(data.title || '').trim();
    if (!title) throw new Error('Le titre est requis');
    if (data.kind === 'LINK') {
        const url = String(data.url || '').trim();
        if (!/^https?:\/\//i.test(url)) throw new Error('Lien invalide (doit commencer par http:// ou https://)');
        return prisma.courseMaterial.create({
            data: { groupId: data.groupId, teacherId: data.teacherId, authorName: data.authorName, title, description: data.description, kind: 'LINK', url },
            select: MATERIAL_LIST_SELECT,
        });
    }
    if (data.kind === 'FILE') {
        const raw = String(data.fileData || '');
        const base64 = raw.includes(',') ? raw.split(',')[1] : raw;
        const size = Math.floor((base64.length * 3) / 4);
        if (!base64) throw new Error('Fichier manquant');
        if (size > MAX_FILE_BYTES) throw new Error('Fichier trop volumineux (5 Mo maximum)');
        return prisma.courseMaterial.create({
            data: {
                groupId: data.groupId, teacherId: data.teacherId, authorName: data.authorName, title, description: data.description,
                kind: 'FILE', fileName: String(data.fileName || 'document').slice(0, 120), mimeType: safeMime(data.mimeType),
                fileSize: size, fileData: base64,
            },
            select: MATERIAL_LIST_SELECT,
        });
    }
    throw new Error('Type invalide');
};

export const getMaterialFile = async (id: string) => {
    const m = await prisma.courseMaterial.findUnique({ where: { id } });
    if (!m || m.kind !== 'FILE' || !m.fileData) return null;
    return { groupId: m.groupId, fileName: m.fileName || 'document', mimeType: m.mimeType || 'application/octet-stream', buffer: Buffer.from(m.fileData, 'base64') };
};

// ---------------- Contrôles (exams) ----------------
export const listExams = (groupIds: string[]) =>
    prisma.exam.findMany({ where: { groupId: { in: groupIds } }, orderBy: { date: 'desc' } });

export const createExam = async (data: { groupId: string; teacherId?: string | null; title: string; date: string; maxScore?: number }) => {
    const title = String(data.title || '').trim();
    if (!title) throw new Error('Le titre est requis');
    const date = new Date(data.date);
    if (isNaN(date.getTime())) throw new Error('Date invalide');
    const maxScore = Number(data.maxScore) > 0 ? Number(data.maxScore) : 20;
    return prisma.exam.create({ data: { groupId: data.groupId, teacherId: data.teacherId, title, date, maxScore, grades: {} } });
};

// grades: { [studentId]: { score, comment } } — scores outside 0..max are rejected
export const saveGrades = async (examId: string, allowedStudentIds: string[], grades: any) => {
    const exam = await prisma.exam.findUnique({ where: { id: examId } });
    if (!exam) throw new Error('Contrôle introuvable');
    const clean: Record<string, { score: number | null; comment?: string }> = {};
    for (const [sid, g] of Object.entries(grades || {}) as [string, any][]) {
        if (!allowedStudentIds.includes(sid)) continue;
        const raw = g?.score;
        const score = raw === '' || raw === null || raw === undefined ? null : Number(raw);
        if (score !== null && (isNaN(score) || score < 0 || score > exam.maxScore)) throw new Error(`Note invalide (0 à ${exam.maxScore})`);
        clean[sid] = { score, ...(g?.comment ? { comment: String(g.comment).slice(0, 300) } : {}) };
    }
    return prisma.exam.update({ where: { id: examId }, data: { grades: clean } });
};

const examAverage = (exam: any): number | null => {
    const scores = Object.values((exam.grades || {}) as Record<string, any>).map((g: any) => g?.score).filter((x: any) => typeof x === 'number');
    return scores.length ? Math.round((scores.reduce((a: number, b: number) => a + b, 0) / scores.length) * 100) / 100 : null;
};

// ---------------- Remarks ----------------
export const listRemarks = (where: { studentId?: string; groupIds?: string[] }) =>
    prisma.remark.findMany({
        where: where.studentId ? { studentId: where.studentId } : { groupId: { in: where.groupIds || [] } },
        orderBy: { createdAt: 'desc' },
        take: 200,
    });

export const createRemark = async (data: { studentId: string; groupId?: string | null; teacherId?: string | null; authorName?: string | null; kind?: string; text: string }) => {
    const text = String(data.text || '').trim();
    if (!text) throw new Error('La remarque est vide');
    const kind = ['POSITIVE', 'NEUTRAL', 'WARNING'].includes(String(data.kind)) ? String(data.kind) : 'NEUTRAL';
    return prisma.remark.create({ data: { studentId: data.studentId, groupId: data.groupId, teacherId: data.teacherId, authorName: data.authorName, kind, text: text.slice(0, 1000) } });
};

// ---------------- Announcements ----------------
export const listAnnouncements = (audience: 'TEACHERS' | 'PARENTS' | 'ADMIN', groupIds: string[] = []) =>
    prisma.announcement.findMany({
        where: audience === 'ADMIN'
            ? {}
            : { audience: { in: ['ALL', audience] }, OR: [{ groupId: null }, { groupId: { in: groupIds } }] },
        orderBy: { createdAt: 'desc' },
        take: 30,
    });

export const createAnnouncement = async (data: { title: string; message: string; audience?: string; groupId?: string | null; authorName?: string | null }) => {
    const title = String(data.title || '').trim(), message = String(data.message || '').trim();
    if (!title || !message) throw new Error('Titre et message requis');
    const audience = ['ALL', 'TEACHERS', 'PARENTS'].includes(String(data.audience)) ? String(data.audience) : 'ALL';
    return prisma.announcement.create({ data: { title: title.slice(0, 150), message: message.slice(0, 2000), audience, groupId: data.groupId || null, authorName: data.authorName } });
};

// ---------------- Views ----------------
// Everything a student / parent sees about learning in the student's groups
export const studentLearning = async (studentId: string, groupIds: string[]) => {
    const [materials, exams, remarks, announcements, groups] = await Promise.all([
        listMaterials(groupIds),
        listExams(groupIds),
        listRemarks({ studentId }),
        listAnnouncements('PARENTS', groupIds),
        prisma.group.findMany({ where: { id: { in: groupIds } }, select: { id: true, name: true, subject: true } }),
    ]);
    const gName = (id: string | null) => groups.find(g => g.id === id)?.subject || groups.find(g => g.id === id)?.name || '';
    return {
        materials: materials.map(m => ({ ...m, subject: gName(m.groupId) })),
        exams: exams.map(e => {
            const g = ((e.grades || {}) as any)[studentId];
            return { id: e.id, title: e.title, date: e.date, maxScore: e.maxScore, subject: gName(e.groupId), score: typeof g?.score === 'number' ? g.score : null, comment: g?.comment || null, average: examAverage(e) };
        }),
        remarks: remarks.map(r => ({ id: r.id, kind: r.kind, text: r.text, author: r.authorName, subject: gName(r.groupId), createdAt: r.createdAt })),
        announcements: announcements.map(a => ({ id: a.id, title: a.title, message: a.message, createdAt: a.createdAt })),
    };
};

// Salary of a teacher for the current academic year
export const teacherSalary = async (teacherId: string) => {
    const rows = await prisma.salaryPayment.findMany({
        where: { personnelId: teacherId, month: { gte: academicStart() } },
        orderBy: { month: 'desc' },
    });
    const items = rows.map(r => {
        const paid = r.status === 'PAID' ? Math.max(r.paidAmount || 0, r.calculatedAmount) : (r.paidAmount || 0);
        return { month: r.month, amount: r.calculatedAmount, paid, remaining: Math.max(0, r.calculatedAmount - paid), status: r.status, paymentDate: r.paymentDate };
    });
    return {
        items,
        totalPaid: items.reduce((s, i) => s + i.paid, 0),
        totalRemaining: items.reduce((s, i) => s + i.remaining, 0),
    };
};

export { examAverage };
