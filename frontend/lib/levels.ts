// School levels shared by the soutien inscription form and the group form.
// Prix page levels look like "LYCÉE", "COLLÈGE", "PRIMAIRE (CP-CE1-CE2)", "1ère BAC", "DIVERS".

export const ALL_LEVELS = 'ALL';

export const SCHOOL_LEVELS = [
    { key: 'PRIMAIRE', label: 'Primaire' },
    { key: 'COLLEGE', label: 'Collège' },
    { key: 'LYCEE', label: 'Lycée' },
];

// Communication (languages) also takes people outside school (client request)
export const OTHER_LEVEL = 'AUTRE';
export const COMMUNICATION_LEVELS = [...SCHOOL_LEVELS, { key: OTHER_LEVEL, label: 'Autre' }];

export const normalizeLevel = (s: string) =>
    String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();

// "LYCÉE" -> LYCEE, "1ère BAC" / "Tronc commun" -> LYCEE, "PRIMAIRE (CP-CE1)" -> PRIMAIRE, anything else -> all levels
export const mapPricingLevel = (raw: string): string => {
    const n = normalizeLevel(raw);
    if (n.startsWith('PRIMAIRE')) return 'PRIMAIRE';
    if (n.startsWith('COLLEGE')) return 'COLLEGE';
    if (n.startsWith('LYCEE') || n.includes('BAC') || n.startsWith('TRONC') || /^TC\b/.test(n)) return 'LYCEE';
    if (n.startsWith('AUTRE')) return 'AUTRE';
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
    return COMMUNICATION_LEVELS.find(l => l.key === code)?.label || raw;
};

// Lycée years (client request): chosen under "Lycée" at registration
export const LYCEE_YEARS = ['Tronc Commun', '1ère année Bac', '2ème année Bac', 'Bac Libre'];

// Year a Prix level is reserved for ("1ère BAC" -> "1ère année Bac"); '' = every Lycée year
export const yearOfPricingLevel = (raw: string): string => {
    const n = normalizeLevel(raw).replace(/[^A-Z0-9]+/g, ' ');
    if (/\bLIBRE\b/.test(n)) return 'Bac Libre';
    if (/\bTRONC\b|\bTC\b/.test(n)) return 'Tronc Commun';
    if (/\b1 ?(ERE|ER|E)?( ANNEE)? ?BAC\b|\bPREMIERE\b/.test(n)) return '1ère année Bac';
    if (/\b2 ?(EME|E)?( ANNEE)? ?BAC\b|\bDEUXIEME\b/.test(n)) return '2ème année Bac';
    return '';
};

// "Lycée · 1ère année Bac", "Collège"…
export const levelWithYear = (level?: string | null, year?: string | null): string => {
    const l = levelLabel(level);
    return year && l ? `${l} · ${year}` : l;
};
