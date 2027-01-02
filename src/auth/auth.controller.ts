import { Request, Response } from 'express';
import { loginUser } from './auth.service';
import { sendSuccess, sendError } from '../utils/response';
import { effectivePermissions } from '../utils/secretaryPermissions';
import { centreSummary } from '../modules/centres/centres.service';
import { AuthRequest } from '../middlewares/auth.middleware';

export const login = async (req: Request, res: Response): Promise<void> => {
    try {
        const { email, password } = req.body;

        // Validate input
        if (typeof email !== 'string' || typeof password !== 'string' || !email || !password || password.length > 200) {
            sendError(res, 'Email and password are required', 'Validation error', 400);
            return;
        }

        const result = await loginUser({ email: email.trim(), password });

        sendSuccess(res, result, 'Login successful', 200);
    } catch (error: any) {
        console.error('Login error:', error.message);
        sendError(res, error.message, 'Login failed', 401);
    }
};

export const getMe = async (req: Request, res: Response): Promise<void> => {
    try {
        const userId = (req as any).user?.id;

        if (!userId) {
            sendError(res, 'User not authenticated', 'Authentication required', 401);
            return;
        }

        const prisma = (await import('../config/database')).default;
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                email: true,
                name: true,
                role: true,
                avatar: true,
                gsm: true,
                whatsapp: true,
                address: true,
                schoolLevel: true,
                certification: true,
                permissions: true,
                createdAt: true,
            },
        });

        if (!user) {
            sendError(res, 'User not found', 'Not found', 404);
            return;
        }

        const { permissions, ...profile } = user;
        sendSuccess(
            res,
            user.role === 'SECRETARY' ? { ...profile, permissions: effectivePermissions(permissions) } : profile,
            'User profile retrieved',
            200
        );
    } catch (error: any) {
        sendError(res, error.message, 'Failed to fetch user profile', 500);
    }
};

// GET /auth/centre — the school of the logged-in account
export const getCentreInfo = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const summary = req.user?.centreId ? await centreSummary(req.user.centreId) : null;
        if (!summary) { sendError(res, 'Centre introuvable', 'Not found', 404); return; }
        sendSuccess(res, summary);
    } catch (error: any) {
        sendError(res, error.message, 'Failed', 500);
    }
};
