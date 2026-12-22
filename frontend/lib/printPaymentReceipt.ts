import type { SchoolProfile } from '@/hooks/useSchoolProfile';

interface PaymentForReceipt {
    id: string;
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

export function printPaymentReceipt(payment: PaymentForReceipt, student: StudentForReceipt, schoolProfile: SchoolProfile) {
    const printWindow = window.open('', '_blank', 'width=800,height=600');
    if (!printWindow) return;

    const receiptNumber = `PAIE-${String(payment.id).slice(-6).toUpperCase()}`;
    const explanation = cleanNote(payment.note);

    printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Reçu de Paiement - ${receiptNumber}</title>
            <style>
                @page { size: 80mm auto; margin: 0; }
                @media print {
                    html, body {
                        margin: 0 !important;
                        padding: 0 !important;
                        width: 80mm !important;
                        overflow: visible !important;
                    }
                    body {
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }
                }
                body {
                    font-family: monospace;
                    font-size: 12px;
                    width: 80mm;
                    margin: 0;
                    padding: 6mm;
                }
                .center { text-align: center; }
                .bold { font-weight: bold; }
                .header { font-size: 18px; margin-bottom: 5px; }
                .medium { font-size: 11px; }
                .title { font-size: 14px; margin: 15px 0; }
                .dashed { border-top: 1px dashed #000; margin: 10px 0; }
                .flex { display: flex; justify-content: space-between; }
            </style>
        </head>
        <body>
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 0px;">
                ${schoolProfile.logo ? `<img src="${schoolProfile.logo}" style="width: 40px; height: 40px; object-fit: contain; margin-right: 6px;" />` : ''}
                <div style="text-align: left; flex: 1; font-size: 10px; line-height: 1.2;">
                    <div class="bold" style="font-size: 12px;">${schoolProfile.schoolName}</div>
                    <div>${schoolProfile.address || ''} ${schoolProfile.phone ? '• Tel: ' + schoolProfile.phone : ''}</div>
                </div>
            </div>

            <div class="center title bold" style="margin: 4px 0 4px;">Reçu de Paiement</div>
            <div class="dashed"></div>

            <div class="flex medium">
                <span>Date: ${new Date(payment.date).toLocaleDateString('fr-FR')}</span>
                <span>No: ${receiptNumber}</span>
            </div>
            <div class="dashed"></div>

            <div class="medium">
                <div>Client: ${student.name} ${student.surname}</div>
                <div>Paiement: ${payment.method === 'CASH' ? 'Espèces' : payment.method === 'CHECK' ? 'Chèque' : payment.method}</div>
            </div>
            <div class="dashed"></div>

            <div class="medium" style="margin-bottom: 2px;">
                <div class="flex bold"><span>Montant:</span><span>${Number(payment.amount).toFixed(2)} MAD</span></div>
            </div>
            ${explanation ? `<div class="medium">${explanation}</div><div class="dashed"></div>` : '<div class="dashed"></div>'}

            <div class="center medium" style="margin-top: 8px;">Merci pour votre paiement!</div>
        </body>
        </html>
    `);

    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 250);
}
