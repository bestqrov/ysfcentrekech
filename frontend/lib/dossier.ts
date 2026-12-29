import api from './api';

// A student already registered (GET /students/match)
export interface Dossier {
    id: string;
    name: string;
    surname: string;
    phone?: string | null;
    cin?: string | null;
    address?: string | null;
    birthPlace?: string | null;
    parentName?: string | null;
    parentPhone?: string | null;
    parentRelation?: string | null;
    schoolLevel?: string | null;
    schoolYear?: string | null;
    currentSchool?: string | null;
    subjects?: Record<string, any> | null;
    createdAt: string;
    inscriptions: { type: string; category: string }[];
    paidThisMonth: Record<string, number>;
    sure: boolean; // same phone or CIN too, not only the same name
}

export const dossierName = (d: { name: string; surname?: string | null }) => `${d.name} ${d.surname && d.surname !== '.' ? d.surname : ''}`.trim();

export const findDossiers = async (q: { name: string; surname?: string; phone?: string; parentPhone?: string; cin?: string }): Promise<Dossier[]> =>
    (await api.get('/students/match', { params: q })).data?.data || [];

// The server refused to create the same person twice: the dossier to use instead
export const existingFrom = (error: any): Dossier | null =>
    error?.response?.status === 409 ? error.response.data?.existing || null : null;

export interface DossierChange { date: string; by?: string; text: string }
export const changesOf = (s: any): DossierChange[] => (Array.isArray(s?.history) ? [...s.history].reverse() : []);
