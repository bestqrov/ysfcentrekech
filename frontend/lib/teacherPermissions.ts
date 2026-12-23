// Sections of the teacher space the admin opens per teacher (Personnel › Professeurs › 🔑).
// Keep the keys in sync with src/utils/teacherPermissions.ts
export interface TeacherSection { key: string; label: string; description: string; sensitive?: boolean }

export const TEACHER_SECTIONS: TeacherSection[] = [
    { key: 'presence', label: 'Présence', description: 'Scanner les cartes et faire l\'appel de ses groupes' },
    { key: 'eleves', label: 'Mes élèves', description: 'Absences et moyennes de ses élèves' },
    { key: 'contacts', label: 'Téléphones des parents', description: 'Voir les numéros et écrire sur WhatsApp', sensitive: true },
    { key: 'cours', label: 'Cours', description: 'Partager des fichiers et des liens avec ses groupes' },
    { key: 'controles', label: 'Contrôles et notes', description: 'Créer des contrôles et saisir les notes' },
    { key: 'remarques', label: 'Remarques', description: 'Écrire des remarques visibles par les parents' },
    { key: 'salaire', label: 'Mon salaire', description: 'Voir ses salaires reçus et restants' },
];

// Same defaults as the server: everything except the parents' phone numbers
export const DEFAULT_TEACHER_PERMISSIONS = TEACHER_SECTIONS.filter(s => s.key !== 'contacts').map(s => s.key);
