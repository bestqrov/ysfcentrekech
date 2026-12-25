// Trainings paid month by month (same split as the server: src/modules/inscriptions/installments.ts)
export const MAX_INSTALLMENTS = 36;

// "6 mois" -> 6, "1 an" -> 12, "Formation complète" -> null
export const monthsOfDuration = (duration?: string | null): number | null => {
    const m = String(duration || '').toLowerCase().match(/(\d+)\s*(mois|month|شهر|أشهر|اشهر|شهور|ans?\b|année|سنة)/);
    if (!m) return null;
    const n = Number(m[1]) * (/^(an|سنة)/.test(m[2]) ? 12 : 1);
    return n >= 1 && n <= MAX_INSTALLMENTS ? n : null;
};

// Payment option of a training: the one chosen for it, otherwise from its duration. 1 = at once
export const paymentMonths = (f?: { installments?: number | null; duration?: string | null } | null) =>
    f?.installments ?? monthsOfDuration(f?.duration) ?? 1;

export const firstInstallment = (amount: number, count: number) => (count > 1 ? Math.floor(amount / count) : amount);

export const dh = (n: number) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;
