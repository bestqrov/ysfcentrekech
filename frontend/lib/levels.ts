// School levels shared by the soutien inscription form and the group form.
// Prix page levels look like "LYCÉE", "COLLÈGE", "PRIMAIRE (CP-CE1-CE2)", "1ère BAC", "DIVERS".

export const ALL_LEVELS = 'ALL';

export const SCHOOL_LEVELS = [
    { key: 'PRIMAIRE', label: 'Primaire' },
    { key: 'COLLEGE', label: 'Collège' },
    { key: 'LYCEE', label: 'Lycée' },
];

export const normalizeLevel = (s: string) =>
    String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();

// "LYCÉE" -> LYCEE, "1ère BAC" -> LYCEE, "PRIMAIRE (CP-CE1)" -> PRIMAIRE, anything else -> all levels
export const mapPricingLevel = (raw: string): string => {
    const n = normalizeLevel(raw);
    if (n.startsWith('PRIMAIRE')) return 'PRIMAIRE';
    if (n.startsWith('COLLEGE')) return 'COLLEGE';
    if (n.startsWith('LYCEE') || n.includes('BAC')) return 'LYCEE';
    return ALL_LEVELS;
};

// Extra precision to show next to the subject name, e.g. "CP-CE1-CE2" or "1ère BAC"
export const levelDetail = (raw: string, code: string): string => {
    const n = normalizeLevel(raw);
    if (code === ALL_LEVELS || n === code) return '';
    const inParens = raw.match(/\(([^)]+)\)/);
    return (inParens ? inParens[1] : raw).trim();
};

export const levelLabel = (raw?: string | null): string => {
    if (!raw) return '';
    const code = mapPricingLevel(raw);
    return SCHOOL_LEVELS.find(l => l.key === code)?.label || raw;
};
