import prisma from '../../config/database';
import { photoLinkOf } from '../../utils/photos';
import { newCardCode } from '../../utils/token';
import { labelForSubjectKey } from '../tuitions/tuitions.service';

// Academic year shown on the card: Sept -> "2026-2027"
export const academicYearLabel = (d = new Date()) => {
    const y = d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1;
    return `${y}-${y + 1}`;
};

const ensureCode = async (s: { id: string; cardCode: string | null }) => {
    if (s.cardCode) return s.cardCode;
    const code = newCardCode();
    await prisma.student.update({ where: { id: s.id }, data: { cardCode: code } });
    return code;
};

// Data needed to print cards (students = soutien, trainees = formation pro)
export const getCards = async (ids?: string[]) => {
    const students = await prisma.student.findMany({
        where: ids && ids.length ? { id: { in: ids } } : { active: true },
        include: { inscriptions: { select: { type: true, category: true } } },
        orderBy: [{ name: 'asc' }, { surname: 'asc' }],
    });
    const year = academicYearLabel();
    const catalog = await prisma.pricing.findMany({ where: { category: { in: ['SOUTIEN', 'COMMUNICATION'] } }, select: { subject: true, category: true } });
    const out = [];
    for (const s of students) {
        const formations = s.inscriptions.filter(i => i.type === 'FORMATION').map(i => i.category);
        const isTrainee = !s.schoolLevel && formations.length > 0;
        out.push({
            id: s.id,
            name: s.name,
            surname: s.surname === '.' ? '' : s.surname,
            photo: photoLinkOf(s),
            birthDate: s.birthDate,
            schoolLevel: s.schoolLevel,
            currentSchool: s.currentSchool,
            schoolYear: (s as any).schoolYear,
            subjects: Object.keys((s.subjects || {}) as Record<string, number>).map(k => labelForSubjectKey(k, catalog)),
            formations,
            isTrainee,
            cardCode: await ensureCode(s),
            year,
        });
    }
    return out;
};

// Teacher cards (Personnel › Professeurs): code YP-XXXX-XXXX scanned at reception
export const getTeacherCards = async (ids?: string[]) => {
    const teachers = await prisma.teacher.findMany({
        where: ids && ids.length ? { id: { in: ids } } : { status: 'Active' },
        include: { groups: { select: { subject: true, level: true } } },
        orderBy: { name: 'asc' },
    });
    const year = academicYearLabel();
    const out = [];
    for (const t of teachers) {
        let cardCode = t.cardCode;
        if (!cardCode) {
            cardCode = newCardCode('YP');
            await prisma.teacher.update({ where: { id: t.id }, data: { cardCode } });
        }
        const subjects = Array.from(new Set([...(t.specialties || []), ...t.groups.map(g => g.subject).filter(Boolean) as string[]]));
        out.push({
            id: t.id,
            name: t.name,
            photo: photoLinkOf(t),
            subjects,
            phone: t.phone,
            since: t.createdAt,
            cardCode,
            year,
        });
    }
    return out;
};
