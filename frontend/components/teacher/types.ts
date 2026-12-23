export interface TStudent { id: string; name: string; surname: string; photo?: string | null; present: boolean | null }
export interface TGroup { id: string; name: string; subject: string; room?: string | null; timeSlots: any[]; students: TStudent[] }
export interface TSpace {
    permissions?: string[]; // sections the admin opened (see lib/teacherPermissions.ts)
    teacher: { id: string; name: string; profileToken?: string | null };
    current: null | { groupId: string; group: string; subject: string; room?: string | null; startTime: string; endTime: string };
    groups: TGroup[];
}
export const fmtDate = (d: string | Date) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
export const monthLabel = (m: string) => { const [y, mo] = m.split('-').map(Number); return new Date(y, (mo || 1) - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); };
export const errMsg = (e: any, fallback: string) => e?.response?.data?.error || e?.response?.data?.message || fallback;
// Moroccan numbers: 06XXXXXXXX / 07XXXXXXXX -> 2126XXXXXXXX for wa.me
export const waNumber = (phone?: string | null) => {
    const d = String(phone || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.startsWith('212')) return d;
    if (d.startsWith('0')) return '212' + d.slice(1);
    return d;
};
