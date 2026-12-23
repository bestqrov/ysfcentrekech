import crypto from 'crypto';

// Unguessable token used in public profile links (/profil/eleve?t=...).
export const newProfileToken = (): string => crypto.randomBytes(18).toString('base64url');

// Student card code, e.g. "YM-7K3P-9QX2": 8 random chars without ambiguous letters (0/O, 1/I/L).
const CARD_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const newCardCode = (prefix: 'YM' | 'YP' = 'YM'): string => {
    const bytes = crypto.randomBytes(8);
    const chars = Array.from(bytes, b => CARD_ALPHABET[b % CARD_ALPHABET.length]).join('');
    return `${prefix}-${chars.slice(0, 4)}-${chars.slice(4)}`;
};

// Teacher cards use YP-XXXX-XXXX (students: YM-XXXX-XXXX)
export const isTeacherCardCode = (code: string) => code.startsWith('YP-');

// Normalise what a scanner/keyboard sends ("ym7k3p9qx2", "YM-7K3P-9QX2 ", "YP-…") to the stored form
export const normalizeCardCode = (raw: string): string => {
    const c = String(raw || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (c.length !== 10 || !(c.startsWith('YM') || c.startsWith('YP'))) return String(raw || '').trim().toUpperCase();
    return `${c.slice(0, 2)}-${c.slice(2, 6)}-${c.slice(6)}`;
};
