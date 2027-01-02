import { Response } from 'express';

interface SuccessResponse {
    success: true;
    data: any;
    message?: string;
}

interface ErrorResponse {
    success: false;
    error: string;
    message?: string;
}

export const sendSuccess = (
    res: Response,
    data: any,
    message?: string,
    statusCode: number = 200
): Response => {
    const response: SuccessResponse = {
        success: true,
        data,
    };

    if (message) {
        response.message = message;
    }

    return res.status(statusCode).json(response);
};

// Messages written by the database or by JavaScript describe the inside of the server:
// they go to the log, the user gets a plain sentence.
const INTERNAL = /prisma|invocation|\n|mongo|ECONN|ENOENT|EACCES|ETIMEDOUT|Cannot (read|set|destructure|convert)|is not (a function|defined|iterable|valid JSON)|undefined|Raw query|Unexpected token|node_modules|\.[jt]s:\d/i;
const GENERIC = 'Opération impossible : vérifiez les données puis réessayez';
const shown = (text: string): string => {
    if (typeof text === 'string' && text && !INTERNAL.test(text)) return text;
    console.error('Hidden error:', text);
    return GENERIC;
};

export const sendError = (
    res: Response,
    error: string,
    message?: string,
    statusCode: number = 400
): Response => {
    const response: ErrorResponse = {
        success: false,
        error: shown(error),
    };

    if (message) {
        response.message = message === error ? response.error : message;
    }

    return res.status(statusCode).json(response);
};
