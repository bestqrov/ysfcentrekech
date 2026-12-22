import crypto from 'crypto';

// Unguessable token used in public profile links (/profil/eleve?t=...).
export const newProfileToken = (): string => crypto.randomBytes(18).toString('base64url');

// Student card code, e.g. "YM-7K3P-9QX2": 8 random chars without ambiguous letters (0/O, 1/I/L).
const CARD_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const newCardCode = (): string => {
    const bytes = crypto.randomBytes(8);
    const chars = Array.from(bytes, b => CARD_ALPHABET[b % CARD_ALPHABET.length]).join('');
    return `YM-${chars.slice(0, 4)}-${chars.slice(4)}`;
};

// Normalise what a scanner/keyboard sends ("ym7k3p9qx2", "YM-7K3P-9QX2 ") to the stored form
export const normalizeCardCode = (raw: string): string => {
    const c = String(raw || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (c.length !== 10 || !c.startsWith('YM')) return String(raw || '').trim().toUpperCase();
    return `YM-${c.slice(2, 6)}-${c.slice(6)}`;
};
