export interface TStudent { id: string; name: string; surname: string; photo?: string | null; present: boolean | null }
export interface TGroup { id: string; name: string; subject: string; room?: string | null; timeSlots: any[]; students: TStudent[] }
export interface TSpace {
    teacher: { id: string; name: string; profileToken?: string | null };
    current: null | { groupId: string; group: string; subject: string; room?: string | null; startTime: string; endTime: string };
    groups: TGroup[];
}
export const fmtDate = (d: string | Date) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
export const monthLabel = (m: string) => { const [y, mo] = m.split('-').map(Number); return new Date(y, (mo || 1) - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); };
export const errMsg = (e: any, fallback: string) => e?.response?.data?.error || e?.response?.data?.message || fallback;
