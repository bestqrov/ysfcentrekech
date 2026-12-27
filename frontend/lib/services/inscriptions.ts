import api from '../api';
import type { Inscription, InscriptionFormData, ApiResponse } from '@/types';

export async function getInscriptions(): Promise<Inscription[]> {
    const response = await api.get<ApiResponse<Inscription[]>>('/inscriptions');
    return response.data.data;
}

export async function getInscriptionById(id: string): Promise<Inscription> {
    const response = await api.get<ApiResponse<Inscription>>(`/inscriptions/${id}`);
    return response.data.data;
}

export async function createInscription(data: InscriptionFormData): Promise<Inscription> {
    const response = await api.post<ApiResponse<Inscription>>('/inscriptions', data);
    return response.data.data;
}

export async function updateInscription(id: string, data: Partial<InscriptionFormData>): Promise<Inscription> {
    const response = await api.put<ApiResponse<Inscription>>(`/inscriptions/${id}`, data);
    return response.data.data;
}

export async function deleteInscription(id: string): Promise<void> {
    await api.delete(`/inscriptions/${id}`);
}

export interface InstallmentDetail extends Inscription {
    amountPaid: number;
    remaining: number;
    schedule: { month: string; subject: string; number: number; amountDue: number; amountPaid: number; status: 'PENDING' | 'PARTIAL' | 'PAID' }[];
}

export async function getInstallments(id: string): Promise<InstallmentDetail> {
    return (await api.get(`/inscriptions/${id}`)).data.data;
}

export async function payInstallment(id: string, data: { amount: number; method: string; paidBefore: number }): Promise<{
    paymentId: string; receiptRef: string | null; lines: { month: string; subject: string; amount: number }[]; amountPaid: number; remaining: number;
}> {
    return (await api.post(`/inscriptions/${id}/pay`, data)).data.data;
}

export interface InscriptionAnalytics {
    receivedToday: { soutien: number; formation: number; communication?: number; other: number; total: number };
    daily: {
        count: number;
        total: number;
        soutien: number;
        formation: number;
    };
    monthly: {
        count: number;
        total: number;
        soutien: number;
        formation: number;
    };
}

export async function getInscriptionAnalytics(): Promise<InscriptionAnalytics> {
    const response = await api.get<ApiResponse<InscriptionAnalytics>>('/inscriptions/analytics');
    return response.data.data;
}

