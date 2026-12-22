import { Request, Response } from 'express';
import { getSettings, getPublicProfile, updateSettings, UpdateSettingsData } from './settings.service';
import { sendSuccess, sendError } from '../../utils/response';

export const get = async (_req: Request, res: Response): Promise<void> => {
    try {
        const settings = await getSettings();
        sendSuccess(res, settings, 'Settings retrieved successfully', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve settings', 500);
    }
};

export const getPublic = async (_req: Request, res: Response): Promise<void> => {
    try {
        const profile = await getPublicProfile();
        sendSuccess(res, profile, 'School profile retrieved successfully', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve school profile', 500);
    }
};

const TEXT_FIELDS = ['director', 'address', 'city', 'phone', 'email', 'contactInfo'] as const;

export const update = async (req: Request, res: Response): Promise<void> => {
    try {
        const body = req.body || {};
        const updateData: UpdateSettingsData = {};

        if (typeof body.schoolName === 'string' && body.schoolName.trim()) {
            updateData.schoolName = body.schoolName.trim();
        }
        if (typeof body.academicYear === 'string' && body.academicYear.trim()) {
            updateData.academicYear = body.academicYear.trim();
        }
        if (body.logo !== undefined) {
            updateData.logo = body.logo || null;
        }
        if (Array.isArray(body.holidays)) {
            const DATE = /^\d{4}-\d{2}-\d{2}$/;
            updateData.holidays = body.holidays
                .filter((h: any) => h && typeof h.label === 'string' && h.label.trim() && DATE.test(h.start) && DATE.test(h.end || h.start))
                .map((h: any) => ({ label: h.label.trim(), start: h.start, end: h.end || h.start }))
                .sort((a: any, b: any) => a.start.localeCompare(b.start));
        }
        for (const field of TEXT_FIELDS) {
            if (body[field] !== undefined) {
                updateData[field] = typeof body[field] === 'string' ? body[field].trim() || null : null;
            }
        }

        const settings = await updateSettings(updateData);
        sendSuccess(res, settings, 'Settings updated successfully', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to update settings', 400);
    }
};
