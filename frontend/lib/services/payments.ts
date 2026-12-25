import api from '../api';
import type { Payment, PaymentFormData, ApiResponse } from '@/types';

export async function getPayments(): Promise<Payment[]> {
    const response = await api.get<ApiResponse<Payment[]>>('/payments');
    return response.data.data;
}

export async function getPaymentById(id: string): Promise<Payment> {
    const response = await api.get<ApiResponse<Payment>>(`/payments/${id}`);
    return response.data.data;
}

export async function createSalaryPayment(data: any): Promise<any> {
    const response = await api.post('/payments/salary', data);
    return response.data.data;
}

export async function getSalaryPayments(month?: string): Promise<any[]> {
    const response = await api.get('/payments/salary', { params: month ? { month } : undefined });
    return response.data.data;
}

// What each person should get for a month, and how it was obtained (server calculation)
export interface SalaryLine {
    personnelId: string;
    amount: number | null; // null: cannot be calculated, see detail
    detail: string;
}

export async function getSalaryCalculation(month: string): Promise<SalaryLine[]> {
    const response = await api.get('/payments/salary/calculation', { params: { month } });
    return response.data.data;
}

export async function generateMonthlySalaries(month: string): Promise<{ created: number; updated: number; skipped: { name: string; reason: string }[] }> {
    const response = await api.post('/payments/salary/generate', { month });
    return response.data.data;
}

export async function paySalaryPayment(id: string): Promise<any> {
    const response = await api.patch(`/payments/salary/${id}/pay`);
    return response.data.data;
}

export async function deleteSalaryPayment(id: string): Promise<void> {
    await api.delete(`/payments/salary/${id}`);
}

export async function createPayment(data: PaymentFormData): Promise<Payment> {
    const response = await api.post<ApiResponse<Payment>>('/payments', data);
    return response.data.data;
}

export async function getPaymentAnalytics() {
    const response = await api.get<ApiResponse<{
        totalReceivedMonth: number;
        today: { soutien: number; formation: number; other: number; total: number };
        receivedYesterday: number;
    }>>('/payments/analytics');
    return response.data.data;
}
