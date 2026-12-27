// Which departments a student belongs to (a student can be in several).
// Communication subjects are stored under a com_ key (see SoutienInscriptionForm).
export type StudentDept = 'SOUTIEN' | 'COMMUNICATION';

export const studentDepartments = (s: any): { soutien: boolean; communication: boolean; formation: boolean } => {
    const keys = Object.keys(s?.subjects || {});
    const types: string[] = (s?.inscriptions || []).map((i: any) => i.type);
    // "Autre" (outside school) only exists in Communication
    const communication = keys.some(k => k.startsWith('com_')) || types.includes('COMMUNICATION') || types.includes('MIXTE') || s?.schoolLevel === 'AUTRE';
    const formation = types.includes('FORMATION');
    const soutien = keys.some(k => !k.startsWith('com_')) || types.includes('SOUTIEN') || types.includes('MIXTE')
        // e.g. imported without subjects: a pupil with a school level is a Soutien pupil
        || (!!s?.schoolLevel && s.schoolLevel !== 'AUTRE' && !communication && !formation);
    return { soutien, communication, formation };
};

export const inDepartment = (s: any, dept: StudentDept | 'ALL') =>
    dept === 'ALL' || (dept === 'SOUTIEN' ? studentDepartments(s).soutien : studentDepartments(s).communication);

// ?dept= of the Élèves page (Soutien when not given)
export const deptFromParam = (v: string | null): StudentDept | 'ALL' =>
    v === 'COMMUNICATION' ? 'COMMUNICATION' : v === 'ALL' ? 'ALL' : 'SOUTIEN';

export const DEPT_TABS: [StudentDept | 'ALL', string][] = [['SOUTIEN', 'Soutien scolaire'], ['COMMUNICATION', 'Communication'], ['ALL', 'Tous']];
