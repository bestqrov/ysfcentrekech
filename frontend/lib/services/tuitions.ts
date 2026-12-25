import api from '../api';

export interface TuitionHistoryEntry {
    id: string;
    studentId: string;
    studentName: string;
    groups: { id: string; name: string }[];
    subjectLabel: string;
    month: string;
    amountPaid: number;
    method: string | null;
    paymentDate: string | null;
}

export interface TuitionRow {
    studentId: string;
    student: { id: string; name: string; surname: string };
    groupId?: string | null;
    subjectKey: string;
    subjectLabel: string;
    month: string;
    amountDue: number;
    amountPaid: number;
    status: 'PENDING' | 'PARTIAL' | 'PAID';
    subjectMismatch?: boolean;
}

export interface UnpaidStudent {
    studentId: string;
    name: string;
    surname: string;
    schoolLevel: string | null;
    parentName: string | null;
    phone: string | null;
    groups: { id: string; name: string }[];
    lines: { month: string; subject: string; remaining: number; inscriptionId?: string }[]; // inscriptionId: training paid by months
    totalDue: number;
    lastReminderAt: string | null;
}

export const tuitionsService = {
    getUnpaid: async (): Promise<UnpaidStudent[]> => (await api.get('/tuitions/unpaid')).data.data,
    markReminded: async (studentId: string): Promise<{ lastReminderAt: string }> =>
        (await api.post(`/tuitions/unpaid/${studentId}/reminded`)).data.data,

    getByGroup: async (groupId: string, month: string): Promise<TuitionRow[]> => {
        const response = await api.get(`/tuitions/group/${groupId}`, { params: { month } });
        return response.data.data;
    },

    getByStudent: async (studentId: string): Promise<TuitionRow[]> => {
        const response = await api.get(`/tuitions/student/${studentId}`);
        return response.data.data;
    },

    mark: async (data: {
        studentId: string;
        subjectKey: string;
        subjectLabel: string;
        groupId?: string | null;
        month: string;
        amountPaid: number;
        method: string;
        note?: string;
        receiptOf?: string; // first payment of the same receipt
    }): Promise<TuitionRow & { paymentId?: string; receiptRef?: string | null }> => {
        const response = await api.post('/tuitions/mark', data);
        return response.data.data;
    },

    getHistory: async (filters: { month?: string; groupId?: string }): Promise<TuitionHistoryEntry[]> => {
        const response = await api.get('/tuitions/history', { params: filters });
        return response.data.data;
    },
};
