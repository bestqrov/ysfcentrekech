import api from '@/lib/api';

export interface Backup { id: string; at: string; kind: 'auto' | 'manual' | 'before-restore' | 'import'; size: number; counts: { students: number; payments: number; records: number }; usable: boolean }
export interface Status { job: { type: 'backup' | 'restore' | 'import'; step: string } | null; last: { type: string; ok: boolean; error?: string; at: string } | null }
export interface Overview extends Status { backups: Backup[]; now: { students: number; payments: number }; permanent: boolean; hasKey: boolean; late: boolean }

const data = (p: Promise<any>) => p.then(r => r.data.data);
export const backupsService = {
    overview: (): Promise<Overview> => data(api.get('/backups')),
    status: (): Promise<Status> => data(api.get('/backups/status')),
    create: () => api.post('/backups'),
    restore: (id: string) => api.post(`/backups/${id}/restore`, { confirm: 'RESTAURER' }),
    import: (file: File) => api.post('/backups/import', file, { headers: { 'Content-Type': 'application/octet-stream' } }),
    // The browser downloads the file itself: it can be big
    download: async (id: string) => { window.location.assign(`${api.defaults.baseURL}${(await data(api.post(`/backups/${id}/link`))).url}`); },
};
