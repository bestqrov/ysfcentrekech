import type { SchoolProfile } from '@/hooks/useSchoolProfile';
import { printSoutienReceipt } from '@/lib/printSoutienReceipt';
import { receiptNumberOf } from '@/lib/receiptNumber';

interface PaymentForReceipt {
    id: string;
    receiptRef?: string | null;
    receiptNo?: number | null;
    amount: number;
    method: string;
    date: string;
    note?: string;
}

interface StudentForReceipt {
    name: string;
    surname: string;
}

// Strips the internal "[recu:TYPE:studentId]" reconciliation tag some
// payments carry in their note, keeping only the human-readable part.
const cleanNote = (note?: string) => (note || '').replace(/^\[recu:[^\]]*\]\s*/, '');

const METHOD_LABELS: Record<string, string> = {
    CASH: 'Cash',
    CHECK: 'Check',
    TRANSFER: 'Virement',
};

// Printed in A5 with the same full YouMed design as every other receipt (client request)
export function printPaymentReceipt(payment: PaymentForReceipt, student: StudentForReceipt, schoolProfile: SchoolProfile) {
    const amount = Number(payment.amount) || 0;
    printSoutienReceipt(
        {
            receiptTitle: 'Reçu de Paiement',
            receiptNumber: receiptNumberOf(payment),
            date: payment.date,
            issuedTo: `${student.name} ${student.surname}`.trim(),
            paymentMethod: METHOD_LABELS[String(payment.method).toUpperCase()] || payment.method,
            items: [{ description: cleanNote(payment.note) || 'Paiement', amount }],
            totalAmount: amount,
        },
        {
            schoolName: schoolProfile.schoolName,
            address: schoolProfile.address,
            city: schoolProfile.city,
            phone: schoolProfile.phone,
            logo: schoolProfile.logo || null,
        },
        'a5'
    );
}
