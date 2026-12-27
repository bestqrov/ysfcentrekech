import prisma from '../../config/database';
import { notArchived } from '../../utils/archived';
import { studentRoom, LimitError } from '../../utils/limits';
import { createStudent } from './students.service';
import { normalizeSubjectKey } from '../tuitions/tuitions.service';

// Bulk import of students from an Excel file (parsed in the browser, sent as rows).
// Each student gets the same record as a manual registration — level, school,
// parent, subjects with their monthly price from Finance › Prix, card code,
// parent link — and optionally a group. No inscription receipt is created:
// these students were registered before (the Reçus page turns every
// inscription into a receipt).

export interface ImportRow {
    name?: string; surname?: string; fullName?: string;
    birthDate?: string; birthPlace?: string;
    phone?: string; email?: string; cin?: string; address?: string;
    parentName?: string; parentPhone?: string; parentRelation?: string;
    level?: string; currentSchool?: string;
    subjects?: string; languages?: string; group?: string;
}

export type RowStatus = 'ok' | 'duplicate' | 'error';
export interface RowReport {
    row: number; // line in the Excel file (header = 1)
    status: RowStatus;
    name: string;
    level: string | null;
    subjects: { key: string; label: string; price: number }[];
    group: string | null;
    errors: string[];
    warnings: string[];
    studentId?: string;
}

export const MAX_ROWS = 2000;

const clean = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();
const norm = (v: unknown) => clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// For subject names: "S.V.T" = "SVT", "Physique + Chim" = "physique chim"
const tight = (v: unknown) => norm(v).replace(/[^a-z0-9]/g, '');

// "2AC", "Collège", "1ère BAC", "CE6", "Tronc commun"… → PRIMAIRE / COLLEGE / LYCEE
export const mapLevel = (raw: unknown): string | null => {
    const n = norm(raw).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!n) return null;
    if (n.startsWith('PRIM') || /^(CP|CE[1-6]|CM[12])/.test(n)) return 'PRIMAIRE';
    if (n.startsWith('COLL') || /^[123](AC|ASC|ANNEECOLLEGE)/.test(n) || n === 'AC') return 'COLLEGE';
    if (n.startsWith('LYC') || n.includes('BAC') || n.startsWith('TC') || n.startsWith('TRONC')) return 'LYCEE';
    if (n.startsWith('AUTRE') || n.startsWith('ADULTE')) return 'AUTRE'; // Communication only
    return null;
};

// Moroccan phone typed in Excel: 612345678 (leading 0 lost) → 0612345678
const phoneOf = (raw: unknown) => {
    let p = clean(raw).replace(/[^\d+]/g, '');
    if (/^[5-7]\d{8}$/.test(p)) p = '0' + p;
    return p;
};

const dateOf = (raw: unknown): Date | undefined => {
    const s = clean(raw);
    if (!s) return undefined;
    let m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
    if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
    m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return undefined;
};

const levelOfPricing = (raw: string) => mapLevel(raw) || 'ALL';

// Classes a Prix level is for: "PRIMAIRE (CP-CE1-CE2)" -> [CP, CE1, CE2], "2 ASC" -> [2 ASC]; [] = whole cycle
const classesOf = (raw: string): string[] => {
    const n = norm(raw).toUpperCase().replace(/[^A-Z0-9]+/g, ' ');
    const primaire = Array.from(new Set((n.match(/\b(CP|CE[1-6]|CM[12]|6 ?EME)\b/g) || []).map(t => (/^6/.test(t) ? 'CE6' : t))));
    if (primaire.length) return primaire;
    const one = lyceeYearOf(raw);
    return one ? [one] : [];
};

// Class from the level cell or a Prix level: "1BAC", "1ère année Bac", "TC", "Bac libre"… ('' = not given)
// Also the Collège class: "1AC", "2 ASC", "3ème année collège" -> "1 ASC"…, and the Primaire class (CP… CE6)
export const lyceeYearOf = (raw: unknown): string => {
    const n = norm(raw).toUpperCase().replace(/[^A-Z0-9]+/g, ' ');
    const primaire = /^(CP|CE[1-6]|CM[12])\b/.exec(n);
    if (primaire) return primaire[1];
    const college = /^([123]) ?(A ?S?C|(EME|ERE|E)? ?ANNEE COLLEGE)\b/.exec(n);
    if (college) return `${college[1]} ASC`;
    if (/\bLIBRE\b/.test(n)) return 'Bac Libre';
    if (/\bTRONC\b|\bTC\b/.test(n)) return 'Tronc Commun';
    if (/\b1 ?(ERE|ER|E)?( ANNEE)? ?BAC\b|\bPREMIERE\b/.test(n)) return '1ère année Bac';
    if (/\b2 ?(EME|E)?( ANNEE)? ?BAC\b|\bDEUXIEME\b/.test(n)) return '2ème année Bac';
    return '';
};

export const analyseRows = async (rows: ImportRow[]): Promise<RowReport[]> => {
    const [pricing, groups, existing] = await Promise.all([
        prisma.pricing.findMany({ where: { category: { in: ['SOUTIEN', 'COMMUNICATION'] } }, select: { subject: true, level: true, price: true, category: true } }),
        prisma.group.findMany({ where: { type: { not: 'FORMATION' } }, select: { id: true, name: true } }),
        prisma.student.findMany({ where: notArchived, select: { name: true, surname: true, phone: true, parentPhone: true } }),
    ]);
    const known = new Set(existing.map(s => `${norm(s.name)}|${norm(s.surname)}|${phoneOf(s.parentPhone || s.phone)}`));
    const seen = new Set<string>();

    return rows.map((r, i) => {
        const errors: string[] = [], warnings: string[] = [];
        let name = clean(r.name), surname = clean(r.surname);
        if (!name && !surname && clean(r.fullName)) {
            const parts = clean(r.fullName).split(' ');
            name = parts.shift() || ''; surname = parts.join(' ');
        }
        if (!name) errors.push('Prénom manquant');
        if (!surname) warnings.push('Nom de famille manquant');

        const level = mapLevel(r.level);
        if (!clean(r.level)) errors.push('Niveau manquant');
        else if (!level) errors.push(`Niveau non reconnu : « ${clean(r.level)} » (Primaire, Collège, Lycée ou Autre)`);

        const parentPhone = phoneOf(r.parentPhone), phone = phoneOf(r.phone);
        if (!parentPhone && !phone) warnings.push('Aucun téléphone');
        if (clean(r.birthDate) && !dateOf(r.birthDate)) warnings.push(`Date de naissance illisible : « ${clean(r.birthDate)} »`);

        // Subjects (Soutien) and languages (Communication): names from Finance › Prix
        // for this level (or for all levels). Languages are stored under a com_ key,
        // like a registration from Communication › Nouvelle inscription.
        const subjects: RowReport['subjects'] = [];
        const year = level ? lyceeYearOf(r.level) : '';
        const pick = (raw: unknown, category: 'SOUTIEN' | 'COMMUNICATION') => {
            const com = category === 'COMMUNICATION';
            for (const label of clean(raw).split(/[,;/]|\s-\s/).map(clean).filter(Boolean)) {
                // Lycée: a price reserved for the student's year comes before the general one
                const forLevel = (level ? pricing.filter(p => (p.category || 'SOUTIEN') === category && [level, 'ALL'].includes(levelOfPricing(p.level || ''))
                    && (!year || !classesOf(p.level).length || classesOf(p.level).includes(year))) : [])
                    // no class given: the general price of the cycle first
                    .sort((a, b) => (Number(!!classesOf(b.level).length) - Number(!!classesOf(a.level).length)) * (year ? 1 : -1));
                const match = forLevel.find(p => tight(p.subject) === tight(label))
                    || (tight(label).length >= 3 ? forLevel.find(p => tight(p.subject).startsWith(tight(label))) : undefined);
                if (!match) { if (level) warnings.push(`${com ? 'Langue' : 'Matière'} inconnue pour ce niveau : « ${label} » (ignorée)`); continue; }
                const key = (com ? 'com_' : '') + normalizeSubjectKey(match.subject);
                if (!subjects.some(s => s.key === key)) subjects.push({ key, label: com ? `Communication · ${match.subject}` : match.subject, price: Number(match.price) || 0 });
            }
        };
        pick(r.subjects, 'SOUTIEN');
        pick(r.languages, 'COMMUNICATION');

        let group: string | null = null;
        if (clean(r.group)) {
            const g = groups.find(x => norm(x.name) === norm(r.group));
            if (g) group = g.name; else warnings.push(`Groupe introuvable : « ${clean(r.group)} » (ignoré)`);
        }

        const sig = `${norm(name)}|${norm(surname)}|${parentPhone || phone}`;
        let status: RowStatus = errors.length ? 'error' : 'ok';
        if (status === 'ok' && known.has(sig)) { status = 'duplicate'; warnings.push('Déjà inscrit (même nom et téléphone) : ignoré'); }
        else if (status === 'ok' && seen.has(sig)) { status = 'duplicate'; warnings.push('Ligne en double dans le fichier : ignorée'); }
        if (status === 'ok') seen.add(sig);

        return { row: i + 2, status, name: `${name} ${surname}`.trim(), level, subjects, group, errors, warnings };
    });
};

export const importRows = async (rows: ImportRow[]) => {
    const report = await analyseRows(rows);
    const toCreate = report.filter(r => r.status === 'ok');
    const room = await studentRoom();
    if (toCreate.length > room) {
        throw new LimitError(room === 0
            ? "Impossible d'ajouter de nouveaux élèves pour le moment. Contactez-nous."
            : `Seulement ${room} élève(s) peuvent encore être ajoutés. Réduisez le fichier ou contactez-nous.`);
    }
    const groups = await prisma.group.findMany({ where: { type: { not: 'FORMATION' } }, select: { id: true, name: true, studentIds: true } });
    for (const r of toCreate) {
        const src = rows[r.row - 2];
        let name = clean(src.name), surname = clean(src.surname);
        if (!name && !surname && clean(src.fullName)) { const p = clean(src.fullName).split(' '); name = p.shift() || ''; surname = p.join(' '); }
        try {
            const st = await createStudent({
                name,
                surname: surname || '.',
                phone: phoneOf(src.phone) || undefined,
                email: clean(src.email) || undefined,
                cin: clean(src.cin) || undefined,
                address: clean(src.address) || undefined,
                birthDate: dateOf(src.birthDate),
                birthPlace: clean(src.birthPlace) || undefined,
                parentName: clean(src.parentName) || undefined,
                parentPhone: phoneOf(src.parentPhone) || undefined,
                parentRelation: clean(src.parentRelation) || undefined,
                schoolLevel: r.level || undefined,
                schoolYear: r.level ? lyceeYearOf(src.level) || undefined : undefined,
                currentSchool: clean(src.currentSchool) || undefined,
                subjects: Object.fromEntries(r.subjects.map(s => [s.key, s.price])),
            } as any);
            r.studentId = st.id;
            const g = r.group ? groups.find(x => x.name === r.group) : null;
            if (g) {
                g.studentIds = [...g.studentIds, st.id];
                await prisma.group.update({ where: { id: g.id }, data: { studentIds: g.studentIds } });
            }
        } catch (e: any) {
            r.status = 'error';
            r.errors.push(e?.isLimit ? e.message : "Échec de l'enregistrement");
        }
    }
    return report;
};
