// Holiday types shown everywhere (admin page, teacher space, parents' pages)
export type HolidayType = 'SCHOOL' | 'NATIONAL' | 'RELIGIOUS';
export interface Holiday { label: string; start: string; end: string; type?: HolidayType }

export const HOLIDAY_TYPES: Record<HolidayType, { label: string; icon: string; chip: string; dot: string }> = {
    SCHOOL: { label: 'Vacances scolaires', icon: '🏖️', chip: 'bg-sky-50 text-sky-800 border-sky-200', dot: 'bg-sky-500' },
    NATIONAL: { label: 'Fêtes nationales', icon: '🇲🇦', chip: 'bg-rose-50 text-rose-800 border-rose-200', dot: 'bg-rose-500' },
    RELIGIOUS: { label: 'Fêtes religieuses', icon: '🕌', chip: 'bg-emerald-50 text-emerald-800 border-emerald-200', dot: 'bg-emerald-500' },
};
export const typeOf = (h: Holiday): HolidayType => (h.type && HOLIDAY_TYPES[h.type] ? h.type : 'SCHOOL');

const pad = (n: number) => String(n).padStart(2, '0');

// Morocco's fixed-date public holidays for a school year (September → August).
// Religious holidays follow the lunar calendar: added by the admin when announced.
const NATIONAL: [number, number, string][] = [
    [10, 31, "Fête de l'Unité"],
    [11, 6, 'Marche Verte'],
    [11, 18, "Fête de l'Indépendance"],
    [1, 1, 'Nouvel An'],
    [1, 11, "Manifeste de l'Indépendance"],
    [1, 14, 'Nouvel An amazigh (Yennayer)'],
    [5, 1, 'Fête du Travail'],
    [7, 30, 'Fête du Trône'],
    [8, 14, 'Allégeance Oued Eddahab'],
    [8, 20, 'Révolution du Roi et du Peuple'],
    [8, 21, 'Fête de la Jeunesse'],
];
export const schoolYearStart = (d = new Date()) => (d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1);
export const nationalHolidays = (startYear = schoolYearStart()): Holiday[] =>
    NATIONAL.map(([m, day, label]) => {
        const y = m >= 9 ? startYear : startYear + 1;
        const date = `${y}-${pad(m)}-${pad(day)}`;
        return { label, start: date, end: date, type: 'NATIONAL' as const };
    }).sort((a, b) => a.start.localeCompare(b.start));

export const fmtRange = (h: Holiday) => {
    const f = (s: string) => new Date(s + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
    return h.start === h.end ? f(h.start) : `${f(h.start)} → ${f(h.end)}`;
};
