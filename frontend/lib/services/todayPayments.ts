import api from '../api';

interface TodayPayment {
    id: string;
    studentId: string;
    amount: number;
    method: string;
    note?: string | null;
    date: string;
    createdAt: string;
    receiptRef?: string | null;
    receiptNo?: number | null;
    student: { name: string; surname: string };
}

// One printed receipt: several payments can share its number (e.g. two subjects paid together)
export interface TodayReceipt extends TodayPayment {
    studentName: string;
    items: { description: string; amount: number }[];
}

// "[recu:TYPE:studentId] " is an internal tag, never shown
const describe = (note?: string | null) => (note || '').replace(/^\[recu:[^\]]*\]\s*/, '') || 'Paiement';

export async function getTodayReceipts(): Promise<TodayReceipt[]> {
    const payments: TodayPayment[] = (await api.get('/payments/today')).data.data || [];
    const receipts = new Map<string, TodayReceipt>();
    for (const p of payments) {
        const key = p.receiptRef ? `${p.studentId}:${p.receiptRef}` : p.id;
        const item = { description: describe(p.note), amount: p.amount };
        const known = receipts.get(key);
        if (known) {
            known.items.push(item);
            known.amount += p.amount;
        } else {
            const surname = p.student.surname === '.' ? '' : p.student.surname;
            receipts.set(key, { ...p, studentName: `${p.student.name} ${surname}`.trim(), items: [item] });
        }
    }
    return Array.from(receipts.values());
}
