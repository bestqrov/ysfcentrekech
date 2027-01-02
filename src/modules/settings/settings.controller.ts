import { Request, Response } from 'express';
import { getSettings, getPublicProfile, getVisitorProfile, updateSettings, UpdateSettingsData } from './settings.service';
import { cleanPrefix } from '../../utils/receiptNumber';
import { AuthRequest } from '../../middlewares/auth.middleware';
import { sendSuccess, sendError } from '../../utils/response';

export const get = async (_req: Request, res: Response): Promise<void> => {
    try {
        const settings = await getSettings();
        sendSuccess(res, settings, 'Settings retrieved successfully', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve settings', 500);
    }
};

export const getPublic = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const profile = req.user ? await getPublicProfile() : await getVisitorProfile();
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
        if (body.receiptPrefix !== undefined) updateData.receiptPrefix = cleanPrefix(body.receiptPrefix);
        if (typeof body.academicYear === 'string' && body.academicYear.trim()) {
            updateData.academicYear = body.academicYear.trim();
        }
        if (body.logo !== undefined) {
            if (body.logo && !/^(data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,|https?:\/\/|\/)[^\s"'<>]+$/.test(String(body.logo))) throw new Error('Logo invalide (PNG, JPG ou WebP)');
            updateData.logo = body.logo || null;
        }
        if (Array.isArray(body.holidays)) {
            const DATE = /^\d{4}-\d{2}-\d{2}$/;
            updateData.holidays = body.holidays
                .filter((h: any) => h && typeof h.label === 'string' && h.label.trim() && DATE.test(h.start) && DATE.test(h.end || h.start))
                .map((h: any) => ({
                    label: h.label.trim(), start: h.start, end: h.end || h.start,
                    type: ['SCHOOL', 'NATIONAL', 'RELIGIOUS'].includes(h.type) ? h.type : 'SCHOOL',
                }))
                .sort((a: any, b: any) => a.start.localeCompare(b.start));
        }
        // Appearance: colours as #rrggbb, font from the list offered in the app
        if (body.theme && typeof body.theme === 'object') {
            const HEX = /^#[0-9a-fA-F]{6}$/;
            const FONT = /^[a-z0-9-]{1,30}$/;
            updateData.theme = {
                primary: HEX.test(body.theme.primary) ? body.theme.primary.toLowerCase() : null,
                sidebar: HEX.test(body.theme.sidebar) ? body.theme.sidebar.toLowerCase() : null,
                font: FONT.test(body.theme.font) ? body.theme.font : null,
            };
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
