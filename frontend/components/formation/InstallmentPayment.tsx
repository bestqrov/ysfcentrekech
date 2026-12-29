'use client';

import { useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getInstallments, payInstallment, type InstallmentDetail } from '@/lib/services/inscriptions';
import { formatMonth } from '@/lib/academicMonths';
import { useSchoolProfile } from '@/hooks/useSchoolProfile';
import { printSoutienReceipt, type SoutienReceiptData } from '@/lib/printSoutienReceipt';
import { receiptNumberOf } from '@/lib/receiptNumber';
import { dh } from '@/lib/installments';

const currentMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const left = (r: { amountDue: number; amountPaid: number }) => Math.round((r.amountDue - r.amountPaid) * 100) / 100;

// What a trainee must pay now: the months already due, otherwise the next one
const suggested = (d: InstallmentDetail) => {
    const open = d.schedule.filter(r => r.status !== 'PAID');
    const due = open.filter(r => r.month <= currentMonth());
    return (due.length ? due : open.slice(0, 1)).reduce((s, r) => s + left(r), 0);
};

// Months of one training, and the form to receive the next payment
export default function InstallmentPayment({ inscriptionId, studentName, onPaid }: { inscriptionId: string; studentName: string; onPaid?: () => void }) {
    const { profile } = useSchoolProfile();
    const [detail, setDetail] = useState<InstallmentDetail | null>(null);
    const [amount, setAmount] = useState('');
    const [method, setMethod] = useState('Cash');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [receipt, setReceipt] = useState<SoutienReceiptData | null>(null);

    const load = useCallback(async () => {
        try {
            const d = await getInstallments(inscriptionId);
            setDetail(d);
            setAmount(String(suggested(d)));
        } catch (e: any) {
            setError(e?.response?.data?.message || 'Impossible de charger les paiements');
        }
    }, [inscriptionId]);
    useEffect(() => { load(); }, [load]);

    const save = async () => {
        if (!detail) return;
        const value = Number(amount);
        if (!(value > 0)) { setError('Montant invalide'); return; }
        if (value > detail.remaining) { setError(`Le montant dépasse le reste à payer (${dh(detail.remaining)})`); return; }
        setError('');
        setSaving(true);
        try {
            const res = await payInstallment(inscriptionId, { amount: value, method, paidBefore: detail.amountPaid });
            setReceipt({
                receiptTitle: 'Reçu de Formation',
                receiptNumber: receiptNumberOf({ id: res.paymentId, receiptRef: res.receiptRef }),
                date: new Date().toISOString(),
                issuedTo: studentName,
                paymentMethod: method,
                items: res.lines.map(l => ({ description: `${l.subject} - ${formatMonth(l.month)}`, amount: l.amount })),
                totalAmount: value,
            });
            await load();
            onPaid?.();
        } catch (e: any) {
            setError(e?.response?.data?.message || "Échec de l'enregistrement");
        } finally {
            setSaving(false);
        }
    };

    if (!detail) return <p className={`text-sm py-4 ${error ? 'text-red-600' : 'text-gray-500'}`}>{error || 'Chargement...'}</p>;

    const month = currentMonth();
    return (
        <div className="rounded-lg border border-gray-200 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-gray-800">{detail.category}</p>
                <p className="text-sm text-gray-600">Payé <b className="text-green-700">{dh(detail.amountPaid)}</b> sur {dh(detail.amount)}</p>
            </div>
            <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                <div className="h-full bg-green-500" style={{ width: `${Math.min(100, (detail.amountPaid / (detail.amount || 1)) * 100)}%` }} />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {detail.schedule.map(r => (
                    <div key={r.number} className={`px-3 py-2 rounded-lg border text-sm ${r.status === 'PAID' ? 'bg-green-50 border-green-200' : r.month <= month ? 'bg-orange-50 border-orange-200' : 'border-gray-200'}`}>
                        <p className="text-gray-800">{formatMonth(r.month)}</p>
                        <p className="text-xs text-gray-500">{r.status === 'PAID' ? 'Payé ✓' : r.status === 'PARTIAL' ? `Reste ${dh(left(r))}` : dh(r.amountDue)}</p>
                    </div>
                ))}
            </div>

            {detail.remaining > 0 ? (
                <div className="flex flex-wrap items-end gap-3">
                    <label className="text-sm text-gray-600 flex-1 min-w-[140px]">Montant reçu (reste {dh(detail.remaining)})
                        <input type="number" min="0" value={amount} onChange={e => setAmount(e.target.value)} className="mt-1 w-full px-3 py-2 border-2 border-gray-200 rounded-lg" />
                    </label>
                    <select value={method} onChange={e => setMethod(e.target.value)} aria-label="Mode de paiement" className="px-3 py-2 border-2 border-gray-200 rounded-lg text-sm">
                        <option value="Cash">Espèces</option>
                        <option value="Virement">Virement</option>
                        <option value="Chèque">Chèque</option>
                    </select>
                    <button onClick={save} disabled={saving} className="px-4 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium disabled:opacity-50">
                        {saving ? 'Enregistrement...' : 'Encaisser'}
                    </button>
                </div>
            ) : <p className="text-sm font-semibold text-green-700">Formation entièrement payée ✓</p>}

            {receipt && (
                <div className="flex flex-wrap items-center justify-between gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2 text-sm text-green-800">
                    <span>{dh(receipt.totalAmount)} enregistrés</span>
                    <button
                        onClick={() => printSoutienReceipt(receipt, { schoolName: profile.schoolName, address: profile.address, city: profile.city, phone: profile.phone, logo: profile.logo }, 'a5')}
                        className="px-3 py-1.5 rounded-lg bg-white border border-green-300 font-medium"
                    >
                        Imprimer le reçu
                    </button>
                </div>
            )}
            {error && <p className="text-red-600 text-sm">{error}</p>}
        </div>
    );
}

export function InstallmentPaymentModal({ inscriptionId, studentName, onClose, onPaid }: { inscriptionId: string; studentName: string; onClose: () => void; onPaid?: () => void }) {
    return (
        <div className="sheet fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4" onClick={e => e.stopPropagation()}>
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
                <div className="flex justify-between items-center px-6 phone:px-4 py-4 border-b border-gray-200 sticky top-0 bg-white z-10">
                    <h2 className="text-lg font-bold text-gray-900">Encaisser : {studentName}</h2>
                    <button onClick={onClose} aria-label="Fermer" className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
                </div>
                <div className="p-6 phone:p-4"><InstallmentPayment inscriptionId={inscriptionId} studentName={studentName} onPaid={onPaid} /></div>
            </div>
        </div>
    );
}
