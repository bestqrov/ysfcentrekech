// Number of students by section (Soutien, Communication, Formation Pro), level and class.
// A student in two sections is counted in both, and once in the totals.
import { studentDepartments } from './departments';
import { CLASS_OPTIONS, COMMUNICATION_LEVELS } from './levels';

export interface CountRow { key: string; label: string; total: number; soutien: number; communication: number; formation: number }
export interface LevelCount extends CountRow { classes: CountRow[] }

export const countStudents = (students: any[]): { all: CountRow; levels: LevelCount[]; severalSections: number } => {
    const info = students.map(s => ({ s, d: studentDepartments(s) }));
    const row = (key: string, label: string, list: typeof info): CountRow => ({
        key, label, total: list.length,
        soutien: list.filter(x => x.d.soutien).length,
        communication: list.filter(x => x.d.communication).length,
        formation: list.filter(x => x.d.formation).length,
    });

    const known = COMMUNICATION_LEVELS.map(l => l.key);
    const levels: LevelCount[] = COMMUNICATION_LEVELS.map(l => {
        const list = info.filter(x => x.s.schoolLevel === l.key);
        const options = CLASS_OPTIONS[l.key]?.options || [];
        // Classes in school order, then any other value saved in a dossier
        const others = Array.from(new Set(list.map(x => x.s.schoolYear).filter((y: any) => y && !options.includes(y)))) as string[];
        const classes = [...options, ...others].map(c => row(c, c, list.filter(x => x.s.schoolYear === c))).filter(c => c.total > 0);
        const without = list.filter(x => !x.s.schoolYear);
        if (options.length && without.length) classes.push(row('', 'Classe non précisée', without));
        return { ...row(l.key, l.label, list), classes };
    });
    const noLevel = info.filter(x => !known.includes(x.s.schoolLevel));
    if (noLevel.length) levels.push({ ...row('NONE', 'Sans niveau scolaire', noLevel), classes: [] });

    return {
        all: row('ALL', 'Total', info),
        levels: levels.filter(l => l.total > 0),
        severalSections: info.filter(x => Number(x.d.soutien) + Number(x.d.communication) + Number(x.d.formation) > 1).length,
    };
};
