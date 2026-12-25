import { newProfileToken } from '../../utils/token';
import prisma from '../../config/database';
import { assertTeacherLimit } from '../../utils/limits';

export interface CreateTeacherData {
    name: string;
    email?: string;
    phone?: string;
    cin?: string;
    dob?: Date | string;
    gender?: string;
    picture?: string;
    photo?: string | null; // data URL from the photo picker; stored as a signed link (src/utils/photos.ts)
    status?: string;
    socialMedia?: any;
    hourlyRate?: number;
    paymentType?: string;
    commission?: number;
    specialties?: string[];
    levels?: string[];
}

export const createTeacher = async (data: CreateTeacherData) => {
    await assertTeacherLimit();
    return await prisma.teacher.create({
        data: { ...data, profileToken: newProfileToken() }
    });
};

export const getAllTeachers = async () => {
    return await prisma.teacher.findMany({
        orderBy: { name: 'asc' },
        include: {
            _count: {
                select: { groups: true }
            }
        }
    });
};

export const updateTeacher = async (id: string, data: Partial<CreateTeacherData>) => {
    return await prisma.teacher.update({
        where: { id },
        data
    });
};

export const deleteTeacher = async (id: string) => {
    await prisma.user.deleteMany({ where: { role: 'TEACHER', teacherId: id } });
    return await prisma.teacher.delete({
        where: { id }
    });
};
