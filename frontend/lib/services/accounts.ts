import api from '@/lib/api';

export interface Account { id: string; name: string; email: string; role: 'ADMIN' | 'SECRETARY' | 'TEACHER'; emailVerifiedAt?: string | null }
export interface SentLink { email: string; phone: string | null; code: string; link: string; sent: boolean }

export const accountsService = {
    list: (): Promise<{ accounts: Account[]; mailReady: boolean }> => api.get('/accounts').then(r => r.data.data),
    link: (id: string): Promise<SentLink> => api.post(`/accounts/${id}/link`, { byEmail: true }).then(r => r.data.data),
    email: (id: string, email: string) => api.put(`/accounts/${id}/email`, { email }),
};

export const errorText = (e: any) => e?.response?.data?.error || e?.response?.data?.message || 'Opération impossible, réessayez';
