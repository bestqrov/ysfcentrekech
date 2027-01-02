import jwt from 'jsonwebtoken';
import { env } from '../config/env';

interface JwtPayload {
    id: string;
    email: string;
    role: string;
    name: string;
    iat?: number; // set by jsonwebtoken
}

export const generateToken = (payload: JwtPayload): string => {
    return jwt.sign(payload, env.JWT_SECRET, {
        algorithm: 'HS256',
        expiresIn: env.JWT_EXPIRES_IN as any,
    });
};

export const verifyToken = (token: string): JwtPayload => {
    try {
        return jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as JwtPayload;
    } catch (error) {
        throw new Error('Invalid or expired token');
    }
};
