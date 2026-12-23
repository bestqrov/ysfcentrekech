import { Request, Response } from 'express';
import { loginUser } from './auth.service';
import { sendSuccess, sendError } from '../utils/response';
import { createUser } from '../modules/users/users.service';
import { effectivePermissions } from '../utils/secretaryPermissions';
import { signupCentre, SignupError, centreSummary } from '../modules/centres/centres.service';
import { loginUser as loginAfterSignup } from './auth.service';
import { AuthRequest } from '../middlewares/auth.middleware';

export const login = async (req: Request, res: Response): Promise<void> => {
    try {
        const { email, password } = req.body;

        // Validate input
        if (!email || !password) {
            sendError(res, 'Email and password are required', 'Validation error', 400);
            return;
        }

        const result = await loginUser({ email, password });

        sendSuccess(res, result, 'Login successful', 200);
    } catch (error: any) {
        console.error('Login error:', error.message);
        sendError(res, error.message, 'Login failed', 401);
    }
};

export const registerAdmin = async (req: Request, res: Response): Promise<void> => {
    try {
        const { email, password, name } = req.body;

        // Validate input
        if (!email || !password || !name) {
            sendError(res, 'Email, password, and name are required', 'Validation error', 400);
            return;
        }

        // Check if any admin already exists
        const prisma = (await import('../config/database')).default;
        const existingAdmin = await prisma.user.findFirst({
            where: { role: 'ADMIN' },
        });

        if (existingAdmin) {
            sendError(res, 'Admin account already exists', 'Registration not allowed', 403);
            return;
        }

        // Create admin user
        const user = await createUser({
            email,
            password,
            name,
            role: 'ADMIN',
        });

        // ... existing code ...
        sendSuccess(res, user, 'Admin account created successfully', 201);
    } catch (error: any) {
        sendError(res, error.message, 'Registration failed', 400);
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

// POST /auth/signup — a new centre starts a free trial with its admin account,
// and is logged in straight away
export const signup = async (req: Request, res: Response): Promise<void> => {
    try {
        await signupCentre(req.body || {});
        const result = await loginAfterSignup({ email: String(req.body.email), password: String(req.body.password) });
        sendSuccess(res, result, 'Centre created', 201);
    } catch (error: any) {
        if (error instanceof SignupError) { sendError(res, error.message, 'Signup failed', 400); return; }
        console.error('Signup error:', error);
        sendError(res, 'Inscription impossible, réessayez', 'Signup failed', 500);
    }
};

// GET /auth/centre — the current centre: plan, trial days left, limits
export const getCentreInfo = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const summary = req.user?.centreId ? await centreSummary(req.user.centreId) : null;
        if (!summary) { sendError(res, 'Centre introuvable', 'Not found', 404); return; }
        sendSuccess(res, summary);
    } catch (error: any) {
        sendError(res, error.message, 'Failed', 500);
    }
};
