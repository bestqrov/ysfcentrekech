import { Request, Response } from 'express';
import { AuthRequest } from '../../middlewares/auth.middleware';
import { pick, webLinkOf } from '../../utils/validate';
import { getSecretaryPermissions } from '../../utils/secretaryPermissions';
import { groupFor } from '../../utils/teacherPay';
import * as groupsService from './groups.service';
import { sendSuccess, sendError } from '../../utils/response';
import { InscriptionType } from '@prisma/client';

const fieldsOf = (body: any): any => {
    const data: any = pick(body, ['name', 'type', 'level', 'subject', 'formationId', 'teacherId', 'room', 'whatsappUrl', 'studentIds', 'timeSlots']);
    if (data.whatsappUrl !== undefined) data.whatsappUrl = webLinkOf(data.whatsappUrl);
    return data;
};

// The timetable shows the groups, not the students' phones and addresses
const STUDENT_SECTIONS = ['eleves', 'mensualites', 'soutien-inscriptions', 'communication-inscriptions', 'formation-inscrits', 'formation-inscription'];
const seenBy = async (user: AuthRequest['user'], groups: any[]) => {
    const out = groups.map(g => groupFor(user?.role, g));
    if (user?.role !== 'SECRETARY' || (await getSecretaryPermissions(user.id)).some(p => STUDENT_SECTIONS.includes(p))) return out;
    return out.map(g => ({ ...g, students: (g.students || []).map((s: any) => ({ id: s.id, name: s.name, surname: s.surname })) }));
};

export const createGroup = async (req: Request, res: Response) => {
    try {
        const group = await groupsService.createGroup(fieldsOf(req.body));
        sendSuccess(res, group, 'Group created successfully', 201);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to create group', 400);
    }
};

export const getAllGroups = async (req: AuthRequest, res: Response) => {
    try {
        const { type } = req.query;
        const groups = await groupsService.getAllGroups(type as InscriptionType);
        sendSuccess(res, await seenBy(req.user, groups), 'Groups retrieved successfully');
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve groups');
    }
};

export const getGroupById = async (req: AuthRequest, res: Response) => {
    try {
        const group = await groupsService.getGroupById(req.params.id);
        sendSuccess(res, (await seenBy(req.user, [group]))[0], 'Group details retrieved successfully');
    } catch (error: any) {
        sendError(res, error.message, 'Group not found', 404);
    }
};

export const updateGroup = async (req: AuthRequest, res: Response) => {
    try {
        const data = req.user?.role === 'SECRETARY' ? { studentIds: req.body?.studentIds } : fieldsOf(req.body);
        if (req.user?.role === 'SECRETARY' && !Array.isArray(data.studentIds)) {
            sendError(res, 'studentIds is required', 'Validation error', 400);
            return;
        }
        const group = await groupsService.updateGroup(req.params.id, data);
        sendSuccess(res, groupFor(req.user?.role, group), 'Group updated successfully');
    } catch (error: any) {
        sendError(res, error.message, 'Failed to update group', 400);
    }
};

export const deleteGroup = async (req: Request, res: Response) => {
    try {
        await groupsService.deleteGroup(req.params.id);
        sendSuccess(res, null, 'Group deleted successfully');
    } catch (error: any) {
        sendError(res, error.message, 'Failed to delete group', 400);
    }
};
