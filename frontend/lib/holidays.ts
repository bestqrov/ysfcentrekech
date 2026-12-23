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

// Full Moroccan calendar per school year: public-school holidays (Ministry of
// National Education, decision n° 047.26 for 2026-2027) and religious holidays
// (forecast dates — the Ministry of Habous confirms them after the crescent is
// sighted, a shift of one day is possible). National holidays come from
// nationalHolidays().
const MOROCCO_CALENDAR: Record<number, Holiday[]> = {
    2026: [
        { label: 'Vacances (1re période)', start: '2026-10-18', end: '2026-10-25', type: 'SCHOOL' },
        { label: 'Vacances (2e période)', start: '2026-12-06', end: '2026-12-13', type: 'SCHOOL' },
        { label: 'Vacances de mi-année', start: '2027-01-24', end: '2027-01-31', type: 'SCHOOL' },
        { label: 'Vacances (4e période)', start: '2027-03-21', end: '2027-03-28', type: 'SCHOOL' },
        { label: 'Vacances (5e période)', start: '2027-05-09', end: '2027-05-16', type: 'SCHOOL' },
        { label: 'Aïd Al-Fitr (date prévue)', start: '2027-03-10', end: '2027-03-11', type: 'RELIGIOUS' },
        { label: 'Aïd Al-Adha (date prévue)', start: '2027-05-17', end: '2027-05-18', type: 'RELIGIOUS' },
        { label: '1er Moharram 1449 (date prévue)', start: '2027-06-06', end: '2027-06-06', type: 'RELIGIOUS' },
        { label: 'Aïd Al-Mawlid (date prévue)', start: '2027-08-15', end: '2027-08-16', type: 'RELIGIOUS' },
    ],
};
export const hasMoroccoCalendar = (startYear = schoolYearStart()) => !!MOROCCO_CALENDAR[startYear];
// National + school + religious holidays of the school year
export const moroccoCalendar = (startYear = schoolYearStart()): Holiday[] =>
    [...nationalHolidays(startYear), ...(MOROCCO_CALENDAR[startYear] || [])].sort((a, b) => a.start.localeCompare(b.start));
