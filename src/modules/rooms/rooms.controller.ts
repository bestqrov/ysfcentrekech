import { Request, Response } from 'express';
import * as roomsService from './rooms.service';
import { sendSuccess, sendError } from '../../utils/response';

export const getAll = async (_req: Request, res: Response): Promise<void> => {
    try {
        sendSuccess(res, await roomsService.getRooms());
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve rooms', 500);
    }
};

export const create = async (req: Request, res: Response): Promise<void> => {
    try {
        sendSuccess(res, await roomsService.createRoom(req.body || {}), 'Room created', 201);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to create room', 400);
    }
};

export const update = async (req: Request, res: Response): Promise<void> => {
    try {
        sendSuccess(res, await roomsService.updateRoom(req.params.id, req.body || {}), 'Room updated');
    } catch (error: any) {
        sendError(res, error.message, 'Failed to update room', 400);
    }
};

export const remove = async (req: Request, res: Response): Promise<void> => {
    try {
        await roomsService.deleteRoom(req.params.id);
        sendSuccess(res, null, 'Room deleted');
    } catch (error: any) {
        sendError(res, error.message, 'Failed to delete room', 400);
    }
};
