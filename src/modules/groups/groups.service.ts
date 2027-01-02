import prisma from '../../config/database';
import { Group, InscriptionType, Prisma } from '@prisma/client';

export interface CreateGroupData {
    name: string;
    type: InscriptionType;
    level?: string;
    subject?: string;
    formationId?: string;
    teacherId?: string;
    room?: string;
    whatsappUrl?: string | null;
    studentIds?: string[];
    timeSlots?: any;
}

export interface UpdateGroupData {
    name?: string;
    level?: string;
    subject?: string;
    formationId?: string;
    teacherId?: string;
    room?: string;
    whatsappUrl?: string | null;
    studentIds?: string[];
    timeSlots?: any;
}

// Nested connections are not limited to the centre by the Prisma extension
// (src/config/database.ts): keep only this centre's students, and refuse another
// centre's teacher or formation. Also drops ids of students deleted meanwhile.
const ownStudentIds = async (ids: string[]) =>
    ids.length ? (await prisma.student.findMany({ where: { id: { in: ids } }, select: { id: true } })).map(s => s.id) : [];
const checkLinks = async (data: { teacherId?: string; formationId?: string }) => {
    if (data.teacherId && !(await prisma.teacher.findUnique({ where: { id: data.teacherId } }))) throw new Error('Professeur introuvable');
    if (data.formationId && !(await prisma.formation.findUnique({ where: { id: data.formationId } }))) throw new Error('Formation introuvable');
};

export const createGroup = async (data: CreateGroupData) => {
    // Basic validation
    if (data.type === 'FORMATION' && !data.formationId) {
        throw new Error('Formation Group requires a formationId');
    }

    await checkLinks(data);
    const studentIds = await ownStudentIds(data.studentIds || []);
    return await prisma.group.create({
        data: {
            name: data.name,
            type: data.type,
            level: data.level,
            subject: data.subject,
            formationId: data.formationId || undefined,
            teacherId: data.teacherId || undefined,
            room: data.room,
            whatsappUrl: data.whatsappUrl,
            timeSlots: data.timeSlots,
            // Connect existing students
            students: {
                connect: studentIds.map(id => ({ id }))
            }
        },
        include: {
            teacher: true,
            students: true,
            formation: true
        }
    });
};

export const getAllGroups = async (type?: InscriptionType) => {
    const where: Prisma.GroupWhereInput = {};
    if (type) {
        where.type = type;
    }

    return await prisma.group.findMany({
        where,
        include: {
            teacher: true,
            students: true,
            formation: true
        },
        orderBy: {
            createdAt: 'desc'
        }
    });
};

export const getGroupById = async (id: string) => {
    const group = await prisma.group.findUnique({
        where: { id },
        include: {
            teacher: true,
            students: true,
            formation: true
        }
    });

    if (!group) throw new Error('Group not found');
    return group;
};

export const updateGroup = async (id: string, data: UpdateGroupData) => {
    await checkLinks(data);
    const { studentIds: sentIds, ...fields } = data;
    const studentIds = sentIds ? await ownStudentIds(sentIds) : null;
    return await prisma.group.update({
        where: { id },
        data: {
            ...fields,
            formationId: data.formationId || undefined,
            teacherId: data.teacherId || undefined,
            students: studentIds ? {
                set: studentIds.map(sid => ({ id: sid }))
            } : undefined
        },
        include: {
            teacher: true,
            students: true,
            formation: true
        }
    });
};

export const deleteGroup = async (id: string) => {
    return await prisma.group.delete({
        where: { id }
    });
};
