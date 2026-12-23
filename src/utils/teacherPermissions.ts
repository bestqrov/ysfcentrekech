// Sections of the teacher space an admin can open or close per teacher
// (Personnel › Professeurs › 🔑). Keep in sync with frontend/lib/teacherPermissions.ts
// Always available: Accueil, Emploi du temps, administration notifications.
export const TEACHER_PERMISSIONS = [
    'presence',   // scan cards / mark attendance
    'eleves',     // "Mes élèves": absences and averages per group
    'contacts',   // parents' phone numbers + WhatsApp in "Mes élèves"
    'cours',      // share course files / links
    'controles',  // contrôles and grades
    'remarques',  // remarks sent to the parents' page
    'salaire',    // own salary on the home tab
] as const;

export type TeacherPermission = (typeof TEACHER_PERMISSIONS)[number];

// What a teacher gets when the admin never set anything: everything that
// existed before, plus "Mes élèves"; parents' phone numbers stay closed.
export const DEFAULT_TEACHER_PERMISSIONS: TeacherPermission[] = ['presence', 'eleves', 'cours', 'controles', 'remarques', 'salaire'];

export const effectiveTeacherPermissions = (stored: unknown): TeacherPermission[] =>
    Array.isArray(stored)
        ? stored.filter((p): p is TeacherPermission => TEACHER_PERMISSIONS.includes(p as any))
        : [...DEFAULT_TEACHER_PERMISSIONS];

export const sanitizeTeacherPermissions = (input: unknown): TeacherPermission[] => {
    if (!Array.isArray(input)) throw new Error('permissions must be a list');
    const unknown = input.filter((p) => !TEACHER_PERMISSIONS.includes(p as any));
    if (unknown.length) throw new Error(`Unknown permissions: ${unknown.join(', ')}`);
    return Array.from(new Set(input as TeacherPermission[]));
};
