import { Request, Response } from 'express';
import { AuthRequest } from '../../middlewares/auth.middleware';
import { amountOf, pick } from '../../utils/validate';
import { teachersFor } from '../../utils/teacherPay';
import * as teachersService from './teachers.service';
import { sendSuccess, sendError } from '../../utils/response';

// Only the teacher's own fields: never a login, a centre or a secret link
const fieldsOf = (body: any): any => {
    const data: any = pick(body, ['name', 'email', 'phone', 'cin', 'dob', 'gender', 'picture', 'photo', 'status', 'socialMedia', 'hourlyRate', 'paymentType', 'commission', 'specialties', 'levels']);
    if (data.hourlyRate != null) data.hourlyRate = amountOf(data.hourlyRate, { label: 'Tarif' });
    if (data.commission != null) data.commission = amountOf(data.commission, { label: 'Pourcentage' });
    return data;
};

export const createTeacher = async (req: Request, res: Response) => {
    try {
        const teacher = await teachersService.createTeacher(fieldsOf(req.body));
        sendSuccess(res, teacher, 'Teacher created successfully', 201);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to create teacher', 400);
    }
};

export const getAllTeachers = async (req: AuthRequest, res: Response) => {
    try {
        const teachers = await teachersService.getAllTeachers();
        sendSuccess(res, teachersFor(req.user?.role, teachers), 'Teachers retrieved successfully');
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve teachers');
    }
};

export const updateTeacher = async (req: Request, res: Response) => {
    try {
        const teacher = await teachersService.updateTeacher(req.params.id, fieldsOf(req.body));
        sendSuccess(res, teacher, 'Teacher updated successfully');
    } catch (error: any) {
        sendError(res, error.message, 'Failed to update teacher', 400);
    }
};

export const deleteTeacher = async (req: Request, res: Response) => {
    try {
        await teachersService.deleteTeacher(req.params.id);
        sendSuccess(res, null, 'Teacher deleted successfully');
    } catch (error: any) {
        sendError(res, error.message, 'Failed to delete teacher', 400);
    }
};
