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
    // Classes too: CP… CM2, CE6 (primaire), 1 ASC… 3 ASC (collège)
    if (n.startsWith('PRIMAIRE') || /^(CP|CE[1-6]|CM[12])\b/.test(n)) return 'PRIMAIRE';
    if (n.startsWith('COLLEGE') || /^[123] ?A?S?C\b/.test(n)) return 'COLLEGE';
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
// Primaire and Collège classes (client request)
export const PRIMAIRE_CLASSES = ['CP', 'CE1', 'CE2', 'CM1', 'CM2', 'CE6'];
export const COLLEGE_CLASSES = ['1 ASC', '2 ASC', '3 ASC'];
// Class choices shown under a level at registration (stored in Student.schoolYear)
export const CLASS_OPTIONS: Record<string, { label: string; options: string[] }> = {
    PRIMAIRE: { label: 'Classe (Primaire)', options: PRIMAIRE_CLASSES },
    COLLEGE: { label: 'Classe (Collège)', options: COLLEGE_CLASSES },
    LYCEE: { label: 'Année (Lycée)', options: LYCEE_YEARS },
};

// Class a Prix level is reserved for ("1ère BAC" -> "1ère année Bac", "2 ASC" -> "2 ASC");
// '' = every class of the cycle
export const yearOfPricingLevel = (raw: string): string => {
    const n = normalizeLevel(raw).replace(/[^A-Z0-9]+/g, ' ');
    const college = /^([123]) ?A?S?C\b/.exec(n);
    if (college) return `${college[1]} ASC`;
    if (/\bLIBRE\b/.test(n)) return 'Bac Libre';
    if (/\bTRONC\b|\bTC\b/.test(n)) return 'Tronc Commun';
    if (/\b1 ?(ERE|ER|E)?( ANNEE)? ?BAC\b|\bPREMIERE\b/.test(n)) return '1ère année Bac';
    if (/\b2 ?(EME|E)?( ANNEE)? ?BAC\b|\bDEUXIEME\b/.test(n)) return '2ème année Bac';
    return '';
};

// Classes a Prix level is reserved for: "CE1" -> [CE1], "PRIMAIRE (CP-CE1-CE2)" -> [CP, CE1, CE2],
// "2 ASC" -> [2 ASC], "1ère BAC" -> [1ère année Bac]; [] = every class of the cycle
export const classesOfPricingLevel = (raw: string): string[] => {
    const n = normalizeLevel(raw).replace(/[^A-Z0-9]+/g, ' ');
    const primaire = Array.from(new Set((n.match(/\b(CP|CE[1-6]|CM[12]|6 ?EME)\b/g) || []).map(t => (/^6/.test(t) ? 'CE6' : t))));
    if (primaire.length) return primaire;
    const one = yearOfPricingLevel(raw);
    return one ? [one] : [];
};

// "Lycée · 1ère année Bac", "Collège"…
export const levelWithYear = (level?: string | null, year?: string | null): string => {
    const l = levelLabel(level);
    return year && l ? `${l} · ${year}` : l;
};

// Levels offered in Finance › Prix (Soutien scolaire), by cycle (client list).
// "Tout le …" = one price for every class of the cycle.
export const PRICING_LEVEL_GROUPS: { cycle: string; levels: string[] }[] = [
    { cycle: 'Primaire', levels: ['PRIMAIRE', 'CP', 'CE1', 'CE2', 'CM1', 'CM2', 'CE6'] },
    { cycle: 'Collège', levels: ['COLLÈGE', '1 ASC', '2 ASC', '3 ASC'] },
    { cycle: 'Lycée', levels: ['LYCÉE', 'TRONC COMMUN', '1 BAC SC.EX', '1 BAC SC.MATH', '1 BAC LETTRES', '1 BAC ÉCONOMIE', '2 BAC SC.MATH', '2 BAC PC/SVT', '2 BAC LETTRES'] },
    { cycle: 'Autres', levels: ['DIVERS'] },
];
export const PRICING_LEVELS = PRICING_LEVEL_GROUPS.flatMap(g => g.levels);
// Prix tables follow the school order (CP before CE1…), unknown levels last
export const pricingLevelOrder = (level: string) => {
    const i = PRICING_LEVELS.findIndex(l => normalizeLevel(l) === normalizeLevel(level));
    return i < 0 ? PRICING_LEVELS.length : i;
};
