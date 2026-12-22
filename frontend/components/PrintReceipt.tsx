import React from 'react';
import { useSchoolProfile } from '@/hooks/useSchoolProfile';

interface PrintReceiptProps {
    studentName: string;
    studentSurname: string;
    phone: string;
    inscriptionFee: number;
    subjectsTotal: number;
    total: number;
    paymentMethod?: string;
    receiptNumber?: string;
}

export const PrintReceipt: React.FC<PrintReceiptProps> = ({
    studentName,
    studentSurname,
    phone,
    inscriptionFee,
    subjectsTotal,
    total,
    paymentMethod = 'Cash',
    receiptNumber,
}) => {
    const { profile } = useSchoolProfile();
    const now = new Date();
    const currentDate = `${now.toLocaleDateString('fr-FR')} ${now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
    const receiptNo = receiptNumber || `RCPT-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 1000)).padStart(3, '0')}`;

    return (
        <div className="receipt-container" style={{
            width: '80mm',
            fontFamily: 'monospace',
            fontSize: '10px',
            lineHeight: '1.15',
            padding: '8mm',
            margin: '0 auto',
            backgroundColor: 'white',
        }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginBottom: '10px', gap: '6px' }}>
                <div style={{ fontSize: '16px', fontWeight: 'bold' }}>
                    {profile.schoolName}
                </div>
                <div style={{ fontSize: '10px' }}>
                    {[profile.address, profile.city].filter(Boolean).join(', ')}{profile.phone ? ` • Tél: ${profile.phone}` : ''}
                </div>
            </div>

            {/* Title */}
            <div style={{
                textAlign: 'center',
                fontSize: '14px',
                fontWeight: 'bold',
                marginBottom: '15px',
                marginTop: '15px'
            }}>
                Reçu Soutien
            </div>

            {/* Dotted line */}
            <div style={{
                borderTop: '1px dashed #000',
                marginBottom: '10px'
            }}></div>

            {/* Date and Receipt Number */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '10px',
                fontSize: '11px'
            }}>
                <span>Date: {currentDate}</span>
                <span>Reçu No: {receiptNo}</span>
            </div>

            {/* Another dotted line */}
            <div style={{
                borderTop: '1px dashed #000',
                marginBottom: '10px'
            }}></div>

            {/* Client Info */}
            <div style={{ marginBottom: '10px', fontSize: '11px' }}>
                <div>Client: {studentName} {studentSurname}</div>
                <div>Paiement: {paymentMethod}</div>
            </div>

            {/* Dotted line */}
            <div style={{
                borderTop: '1px dashed #000',
                marginBottom: '10px'
            }}></div>

            {/* Description Table Header */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontWeight: 'bold',
                marginBottom: '8px',
                fontSize: '11px'
            }}>
                <span>Description</span>
                <span>Montant</span>
            </div>

            {/* Items */}
            <div style={{ marginBottom: '10px', fontSize: '11px' }}>
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: '5px'
                }}>
                    <span>Inscription Fee</span>
                    <span>{inscriptionFee.toFixed(2)} MAD</span>
                </div>
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: '5px'
                }}>
                    <span>Subjects Total</span>
                    <span>{subjectsTotal.toFixed(2)} MAD</span>
                </div>
            </div>

            {/* Dotted line */}
            <div style={{
                borderTop: '1px dashed #000',
                marginBottom: '10px'
            }}></div>

            {/* Totals */}
            <div style={{ fontSize: '11px', marginBottom: '15px' }}>
                <div style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    marginBottom: '3px'
                }}>
                    <span style={{ marginRight: '10px' }}>Total:</span>
                    <span style={{ fontWeight: 'bold' }}>{total.toFixed(2)} MAD</span>
                </div>
            </div>

            {/* Footer */}
            <div style={{
                textAlign: 'center',
                marginTop: '20px',
                fontSize: '11px'
            }}>
                Merci pour votre visite!
            </div>

            <style jsx>{`
                @media print {
                    html, body {
                        margin: 0 !important;
                        padding: 0 !important;
                        width: 80mm !important;
                        height: auto !important;
                    }
                    .receipt-container {
                        width: 80mm !important;
                        margin: 0 !important;
                        padding: 4mm !important;
                        box-shadow: none !important;
                    }
                    @page {
                        margin: 0;
                    }
                }
            `}</style>
        </div>
    );
};

export default PrintReceipt;
