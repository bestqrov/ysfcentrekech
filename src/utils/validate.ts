// Checks on what the browser sends. The messages are shown to the user.
const MAX_AMOUNT = 10_000_000;

export const amountOf = (value: unknown, { zero = true, label = 'Montant' } = {}): number => {
    const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
    if (!Number.isFinite(n) || n < 0 || n > MAX_AMOUNT || (!zero && n === 0)) throw new Error(`${label} invalide`);
    return n;
};

export const dateOf = (value: unknown): Date => {
    const d = new Date(value as any);
    if (isNaN(d.getTime()) || d.getFullYear() < 1900 || d.getFullYear() > 2100) throw new Error('Date invalide');
    return d;
};

export const emailOf = (value: unknown): string => {
    const email = String(typeof value === 'string' ? value : '').trim().toLowerCase();
    if (email.length > 120 || !/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email)) throw new Error('E-mail invalide');
    return email;
};

export const MIN_PASSWORD = 8;
export const passwordOf = (value: unknown): string => {
    if (typeof value !== 'string' || value.length < MIN_PASSWORD || value.length > 200) throw new Error(`Mot de passe : ${MIN_PASSWORD} caractères minimum`);
    return value;
};

// { maths: 200, svt: true… }: prices (or yes/no in old records)
export const subjectsOf = (value: unknown): Record<string, any> | null => {
    if (value === null) return null;
    if (typeof value !== 'object' || Array.isArray(value)) throw new Error('Matières invalides');
    const entries = Object.entries(value as object);
    if (entries.length > 100) throw new Error('Matières invalides');
    for (const [k, v] of entries) {
        if (k === '__proto__' || k.length > 100) throw new Error('Matières invalides');
        if (v !== null && typeof v !== 'boolean' && v !== '') amountOf(v, { label: 'Prix' });
    }
    return value as Record<string, any>;
};

export const webLinkOf = (value: unknown): string | null => {
    let url = String(value ?? '').trim();
    if (!url) return null;
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$)/i.test(url)) url = `https://${url}`; // pasted without https://
    if (url.length > 500 || !/^https?:\/\/[^\s"'<>]+$/i.test(url)) throw new Error('Lien invalide (doit commencer par https://)');
    return url;
};

// Only the listed fields of a request
export const pick = <K extends string>(body: any, keys: readonly K[]): Partial<Record<K, any>> => {
    const out: any = {};
    for (const k of keys) if (body && Object.prototype.hasOwnProperty.call(body, k) && body[k] !== undefined) out[k] = body[k];
    return out;
};
