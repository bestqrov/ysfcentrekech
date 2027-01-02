import { createHash } from 'crypto';
import fs from 'fs';
import express, { NextFunction, Request, Response } from 'express';
import { verifyToken } from '../utils/jwt';

// Headers of every answer: what the browser may do with it
export const securityHeaders = (req: Request, res: Response, next: NextFunction): void => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin'); // the parents' links hold a secret
    res.setHeader('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=(), payment=(), usb=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (req.secure) res.setHeader('Strict-Transport-Security', 'max-age=15552000');
    next();
};

// Answers of the API: never shown as a page, never kept on a shared computer
export const apiHeaders = (_req: Request, res: Response, next: NextFunction): void => {
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    res.setHeader('Cache-Control', 'no-store');
    next();
};

// Pages: only our own scripts run. The few scripts written inside a page by Next
// are allowed one by one, by their hash, so text typed by somebody never runs.
const policies = new Map<string, string>();
export const pagePolicy = (file: string): string => {
    const known = policies.get(file);
    if (known) return known;
    const html = fs.readFileSync(file, 'utf8');
    const hashes = new Set<string>();
    for (const m of html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
        if (m[1]) hashes.add(`'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
    }
    const policy = [
        "default-src 'self'",
        `script-src 'self' ${[...hashes].join(' ')}`.trim(),
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob: https:",
        "font-src 'self' data:",
        "media-src 'self' blob:",
        "connect-src 'self' https://api.aladhan.com", // prayer times
        "worker-src 'self' blob:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
    ].join('; ');
    policies.set(file, policy);
    return policy;
};

// Photos and course files travel inside the JSON: large bodies are read only for
// somebody who is logged in.
const small = express.json({ limit: '100kb' });
const large = express.json({ limit: '50mb' });
export const jsonBody = (req: Request, res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;
    let known = false;
    if (header?.startsWith('Bearer ')) { try { verifyToken(header.slice(7)); known = true; } catch { /* old or false token */ } }
    (known ? large : small)(req, res, next);
};

// Secrets that no page needs, wherever they are in an answer (see profiles.routes.ts for the links)
const HIDDEN = new Set(['password', 'profileToken', 'familyToken', 'codeHash']);
export const hideSecrets = (key: string, value: unknown) => (HIDDEN.has(key) ? undefined : value);
