// Sections of the secretary dashboard an admin can open or close.
// Keep the keys in sync with src/utils/secretaryPermissions.ts
export interface SecretarySection {
    key: string;
    label: string;
    description: string;
    paths: string[]; // secretary pages covered by this permission
}

export const SECRETARY_SECTIONS: SecretarySection[] = [
    { key: 'pointage', label: 'Pointage (cartes)', description: 'Scanner les cartes des élèves', paths: ['/secretary/pointage'] },
    { key: 'emploi-du-temps', label: 'Emploi du temps', description: "Voir l'emploi du temps de l'école", paths: ['/secretary/emploi-du-temps'] },
    { key: 'soutien-inscriptions', label: 'Inscriptions Soutien', description: 'Inscrire un élève au soutien scolaire', paths: ['/secretary/inscriptions'] },
    { key: 'communication-inscriptions', label: 'Inscriptions Communication', description: 'Inscrire un élève aux cours de langues (Communication)', paths: ['/secretary/communication/inscription'] },
    { key: 'mensualites', label: 'Mensualités', description: 'Voir et encaisser les mensualités du soutien, rappeler les impayés', paths: ['/secretary/soutien-scolaire/mensualite', '/secretary/impayes'] },
    { key: 'eleves', label: 'Liste des élèves', description: 'Voir les élèves, cartes et liens parents', paths: ['/secretary/students'] },
    { key: 'formation-inscrits', label: 'Inscrits Formation Pro', description: 'Voir les stagiaires et leurs paiements', paths: ['/secretary/formation-pro'] },
    { key: 'formation-inscription', label: 'Inscription Formation Pro', description: 'Inscrire un stagiaire', paths: ['/secretary/formation-pro/inscription'] },
    { key: 'recus', label: 'Reçus', description: 'Imprimer les reçus', paths: ['/secretary/recus', '/secretary/recu'] },
];

// Section a secretary page belongs to (null = always open, e.g. the dashboard)
export const sectionForPath = (path: string): SecretarySection | null =>
    SECRETARY_SECTIONS.find(s => s.paths.includes(path.split('?')[0].replace(/\/$/, ''))) || null;

export const hasPermission = (permissions: string[] | undefined, key: string) =>
    !!permissions?.includes(key);
