// Reading the students import file (Élèves › Importer): header recognition and
// row extraction, shared by the page and its tests.

export type Field = 'name' | 'surname' | 'fullName' | 'birthDate' | 'birthPlace' | 'phone' | 'email' | 'cin' | 'address'
    | 'parentName' | 'parentPhone' | 'parentRelation' | 'level' | 'currentSchool' | 'subjects' | 'languages' | 'group';

// Template columns, in order
export const TEMPLATE: { field: Field; header: string; example: [string, string] }[] = [
    { field: 'name', header: 'Prénom', example: ['Yassine', 'Salma'] },
    { field: 'surname', header: 'Nom', example: ['Amrani', 'Bennani'] },
    { field: 'phone', header: 'Téléphone élève', example: ['', '0661223344'] },
    { field: 'parentName', header: 'Fille ou fils de', example: ['Mohamed Amrani', 'Fatima Zahra'] },
    { field: 'parentPhone', header: 'Téléphone parent', example: ['0612345678', '0698765432'] },
    { field: 'level', header: 'Niveau', example: ['Collège', 'Lycée'] },
    { field: 'currentSchool', header: 'Établissement', example: ['Collège Ibn Sina', 'Lycée Hassan II'] },
    { field: 'subjects', header: 'Matières (Soutien)', example: ['Maths, Français', 'Physique, SVT'] },
    { field: 'languages', header: 'Langues (Communication)', example: ['Anglaise', ''] },
    { field: 'group', header: 'Groupe', example: ['', ''] },
    { field: 'address', header: 'Adresse', example: ['', ''] },
];

// Accepted header spellings (accents, case and spaces ignored)
const SYNONYMS: Record<string, Field> = {};
const add = (f: Field, ...names: string[]) => names.forEach(n => { SYNONYMS[key(n)] = f; });
export function key(s: unknown) { return String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]/g, ''); }
add('name', 'prénom', 'prenom', 'first name', 'firstname', 'الاسم', 'الإسم');
add('surname', 'nom', 'nom de famille', 'last name', 'lastname', 'النسب');
add('fullName', 'nom complet', 'nom et prénom', 'nom prénom', 'élève', 'eleve', 'الاسم الكامل');
add('birthDate', 'date de naissance', 'naissance', 'né le', 'date naissance', 'تاريخ الازدياد');
add('birthPlace', 'lieu de naissance', 'مكان الازدياد');
add('phone', 'téléphone élève', 'tel élève', 'téléphone', 'telephone', 'tél', 'gsm', 'هاتف التلميذ');
add('email', 'email', 'e-mail', 'mail');
add('cin', 'cin');
add('address', 'adresse', 'العنوان');
add('parentName', 'fille ou fils de', 'fils de', 'fille de', 'nom du parent', 'parent', 'tuteur', 'nom parent', 'ولي الأمر', 'الولي');
add('parentPhone', 'téléphone parent', 'tel parent', 'gsm parent', 'téléphone du parent', 'هاتف الولي');
add('parentRelation', 'lien de parenté', 'lien', 'relation', 'صلة القرابة');
add('level', 'niveau', 'niveau scolaire', 'classe', 'المستوى');
add('currentSchool', 'établissement', 'etablissement', 'école', 'ecole', 'المؤسسة');
add('subjects', 'matières', 'matieres', 'matière', 'cours', 'matières (soutien)', 'matières soutien', 'المواد');
add('languages', 'langues (communication)', 'langues', 'langue', 'communication', 'langues communication', 'اللغات');
add('group', 'groupe', 'المجموعة');

export const cellText = (v: unknown) => {
    if (v instanceof Date) {
        const p = (n: number) => String(n).padStart(2, '0');
        return `${v.getUTCFullYear()}-${p(v.getUTCMonth() + 1)}-${p(v.getUTCDate())}`;
    }
    return v === null || v === undefined ? '' : String(v).trim();
};

// Minimal CSV reader (comma or semicolon, quoted cells)
export const parseCsv = (text: string): string[][] => {
    const sep = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    const rows: string[][] = []; let row: string[] = []; let cell = ''; let q = false;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
        else if (c === '"') q = true;
        else if (c === sep) { row.push(cell); cell = ''; }
        else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
        else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
};


// Table (first sheet) → one object per student, keyed by field
export const tableToRows = (table: unknown[][]) => {
    const headerIndex = table.findIndex(r => r.some(c => SYNONYMS[key(c)]));
    if (headerIndex < 0) throw new Error('Ligne des titres introuvable : utilisez le modèle (Prénom, Nom, Niveau…)');
    const fields = table[headerIndex].map(c => SYNONYMS[key(c)] || null);
    const rows = table.slice(headerIndex + 1)
        .map(r => Object.fromEntries(fields.map((f, i) => [f, cellText(r[i])]).filter(([f]) => f)) as Record<string, string>)
        .filter(o => Object.values(o).some(Boolean));
    if (!rows.length) throw new Error('Aucun élève trouvé dans le fichier');
    const has = new Set(fields.filter(Boolean));
    const missing = [!has.has('name') && !has.has('fullName') ? 'Prénom' : '', !has.has('level') ? 'Niveau' : ''].filter(Boolean);
    return { rows, missing };
};
