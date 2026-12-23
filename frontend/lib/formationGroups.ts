import { groupsService } from '@/lib/services/groups';

// Formation Pro groups and membership changes (groups store their studentIds)
export const loadFormationGroups = async (): Promise<any[]> => (await groupsService.getAll('FORMATION')) || [];

const idsOf = (g: any): string[] => g.studentIds || g.students?.map((s: any) => s.id) || [];
const norm = (s: unknown) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

// Groups of a formation (by id or by name — inscriptions store the name)
export const groupsOfFormation = (groups: any[], formation: { id?: string; name?: string }) =>
    groups.filter(g => (formation.id && g.formation?.id === formation.id) || (formation.name && norm(g.formation?.name) === norm(formation.name)));

export const groupOfStudent = (groups: any[], studentId: string) => groups.find(g => idsOf(g).includes(studentId)) || null;

export const addToGroup = async (group: any, studentId: string) => {
    const ids = idsOf(group);
    if (!ids.includes(studentId)) await groupsService.update(group.id, { studentIds: [...ids, studentId] });
};

export const removeFromGroup = async (group: any, studentId: string) => {
    const ids = idsOf(group);
    if (ids.includes(studentId)) await groupsService.update(group.id, { studentIds: ids.filter(id => id !== studentId) });
};
