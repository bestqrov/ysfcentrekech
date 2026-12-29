'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { tuitionsService, TuitionRow } from '@/lib/services/tuitions';
import { formatMonth } from '@/lib/academicMonths';
import { useSchoolProfile } from '@/hooks/useSchoolProfile';
import { printSoutienReceipt, type SoutienReceiptData } from '@/lib/printSoutienReceipt';
import { receiptNumberOf } from '@/lib/receiptNumber';

interface Props {
    studentId: string;
    studentName: string;
}

interface SubjectSummary {
    subjectKey: string;
    subjectLabel: string;
    lastPaidMonth: string | null;
    // Non-PAID months in chronological order; the first one is the next month to pay.
    unpaid: TuitionRow[];
    // Non-PAID months strictly before the current calendar month.
    overdue: TuitionRow[];
}

const cellKey = (subjectKey: string, month: string) => `${subjectKey}::${month}`;

const remainingOf = (row: TuitionRow) => row.amountDue - row.amountPaid;

const currentYearMonth = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const formatMonthShort = (month: string) => formatMonth(month).split(' ')[0];

export default function PaymentChecklist({ studentId, studentName }: Props) {
    const { profile } = useSchoolProfile();
    const [rows, setRows] = useState<TuitionRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    // Checked subject/month cells to pay, and an optional custom amount (partial payment).
    const [checked, setChecked] = useState<Set<string>>(new Set());
    const [customAmount, setCustomAmount] = useState('');
    const [method, setMethod] = useState('Cash');
    const [loadError, setLoadError] = useState('');
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [showOverdueDialog, setShowOverdueDialog] = useState(false);
    const [lastReceipt, setLastReceipt] = useState<SoutienReceiptData | null>(null);
    const loadRequestRef = useRef(0);

    // isRefresh=true is used after a successful save: it re-fetches the grid
    // without blanking out the checklist (and the just-enabled Imprimer button)
    // behind a "Chargement..." screen, and without re-opening the overdue dialog.
    const loadGrid = (isRefresh = false) => {
        const requestId = ++loadRequestRef.current;
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        tuitionsService
            .getByStudent(studentId)
            .then((data) => {
                if (loadRequestRef.current !== requestId) return;
                setRows(data);
                if (!isRefresh) setShowOverdueDialog(true);
            })
            .catch((err) => {
                if (loadRequestRef.current !== requestId) return;
                setLoadError(err.response?.data?.message || 'Impossible de charger les paiements');
            })
            .finally(() => {
                if (loadRequestRef.current !== requestId) return;
                setLoading(false);
                setRefreshing(false);
            });
    };

    useEffect(() => {
        setRows([]);
        setChecked(new Set());
        setCustomAmount('');
        setFormError('');
        setLoadError('');
        setLastReceipt(null);
        setShowOverdueDialog(false);
        loadGrid();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [studentId]);

    const subjects = useMemo<SubjectSummary[]>(() => {
        const today = currentYearMonth();
        const bySubject = new Map<string, TuitionRow[]>();
        for (const row of rows) {
            if (!bySubject.has(row.subjectKey)) bySubject.set(row.subjectKey, []);
            bySubject.get(row.subjectKey)!.push(row);
        }
        return Array.from(bySubject.entries()).map(([subjectKey, subjectRows]) => {
            const sorted = [...subjectRows].sort((a, b) => a.month.localeCompare(b.month));
            const paid = sorted.filter((r) => r.status === 'PAID');
            const unpaid = sorted.filter((r) => r.status !== 'PAID');
            return {
                subjectKey,
                subjectLabel: sorted[0].subjectLabel,
                lastPaidMonth: paid.length > 0 ? paid[paid.length - 1].month : null,
                unpaid,
                overdue: unpaid.filter((r) => r.month < today),
            };
        });
    }, [rows]);

    const overdueSubjects = subjects.filter((s) => s.overdue.length > 0);

    const checkedRows = useMemo(
        () =>
            subjects
                .flatMap((s) => s.unpaid)
                .filter((row) => checked.has(cellKey(row.subjectKey, row.month)))
                .sort((a, b) => a.month.localeCompare(b.month)),
        [subjects, checked]
    );
    const totalDue = checkedRows.reduce((sum, row) => sum + remainingOf(row), 0);
    const amountToPay = customAmount !== '' ? Number(customAmount) : totalDue;

    const toggleChecked = (row: TuitionRow) => {
        const key = cellKey(row.subjectKey, row.month);
        setChecked((prev) => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
        setCustomAmount('');
    };

    const payOverdueMonths = () => {
        setChecked(new Set(overdueSubjects.flatMap((s) => s.overdue.map((r) => cellKey(r.subjectKey, r.month)))));
        setCustomAmount('');
        setShowOverdueDialog(false);
    };

    const handleSubmit = async () => {
        setFormError('');
        setLastReceipt(null);

        if (checkedRows.length === 0) {
            setFormError('Cochez au moins un mois à payer');
            return;
        }
        if (isNaN(amountToPay) || amountToPay <= 0) {
            setFormError('Montant invalide');
            return;
        }
        if (amountToPay > totalDue) {
            setFormError(`Le montant dépasse le total à payer (${totalDue} DH)`);
            return;
        }

        // Spread the amount over the checked months, oldest first; the last
        // one may end up partially paid if a smaller amount was typed.
        const items: { row: TuitionRow; newAmountPaid: number }[] = [];
        let left = amountToPay;
        for (const row of checkedRows) {
            if (left <= 0) break;
            const portion = Math.min(left, remainingOf(row));
            items.push({ row, newAmountPaid: row.amountPaid + portion });
            left -= portion;
        }

        setSubmitting(true);
        const receiptItems: { description: string; amount: number }[] = [];
        let total = 0;
        let firstPayment: { id?: string; receiptRef?: string | null } | null = null; // its number is the receipt's
        let failure: { row: TuitionRow; message: string } | null = null;

        for (const { row, newAmountPaid } of items) {
            try {
                const saved = await tuitionsService.mark({
                    studentId: row.studentId,
                    subjectKey: row.subjectKey,
                    subjectLabel: row.subjectLabel,
                    groupId: row.groupId,
                    month: row.month,
                    amountPaid: newAmountPaid,
                    method,
                    receiptOf: firstPayment?.id,
                });
                firstPayment = firstPayment || { id: saved.paymentId, receiptRef: saved.receiptRef };
                const delta = newAmountPaid - row.amountPaid;
                receiptItems.push({ description: `${row.subjectLabel} - ${formatMonth(row.month)}`, amount: delta });
                total += delta;
            } catch (err: any) {
                failure = { row, message: err.response?.data?.message || "Échec de l'enregistrement" };
                break;
            }
        }

        // Reset the selection and refresh from the server so the summary reflects
        // reality even on a partial failure.
        if (receiptItems.length > 0) {
            setChecked(new Set());
            setCustomAmount('');
            loadGrid(true);
        }

        if (failure) {
            const prefix = receiptItems.length > 0
                ? `${receiptItems.length} mois enregistré(s), puis erreur sur ${failure.row.subjectLabel} - ${formatMonth(failure.row.month)}: `
                : '';
            setFormError(`${prefix}${failure.message}`);
        }
        if (receiptItems.length > 0) {
            setLastReceipt({
                receiptNumber: receiptNumberOf(firstPayment),
                date: new Date().toISOString(),
                issuedTo: studentName,
                paymentMethod: method,
                items: receiptItems,
                totalAmount: total,
            });
        }
        setSubmitting(false);
    };

    // Printed directly in A5 with the full YouMed design (client request)
    const printReceipt = (receipt: SoutienReceiptData) => {
        printSoutienReceipt(
            { ...receipt, receiptTitle: 'Reçu de Mensualité' },
            { schoolName: profile.schoolName, address: profile.address, city: profile.city, phone: profile.phone, logo: profile.logo },
            'a5'
        );
    };

    if (loading) return <p className="text-gray-500 text-sm py-4">Chargement...</p>;

    if (loadError) return <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm">{loadError}</div>;

    if (rows.length === 0) {
        return <p className="text-gray-500 text-center py-8 text-sm">Cet élève n'a aucune matière enregistrée</p>;
    }

    return (
        <div className="space-y-4">

            {showOverdueDialog && overdueSubjects.length > 0 && (
                <div className="sheet fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6 phone:p-4 space-y-4">
                        <div className="flex items-center gap-3 text-orange-600">
                            <AlertTriangle size={24} />
                            <h3 className="text-lg font-bold">Mois non payés</h3>
                        </div>
                        <p className="text-sm text-gray-700">
                            <span className="font-semibold">{studentName}</span> n'a pas encore payé :
                        </p>
                        <ul className="space-y-2">
                            {overdueSubjects.map((s) => (
                                <li key={s.subjectKey} className="bg-orange-50 border border-orange-200 rounded-lg px-3 py-2 text-sm">
                                    <span className="font-semibold text-gray-800">{s.subjectLabel} : </span>
                                    <span className="text-orange-800">{s.overdue.map((r) => formatMonth(r.month)).join(', ')}</span>
                                </li>
                            ))}
                        </ul>
                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                onClick={() => setShowOverdueDialog(false)}
                                className="px-4 py-2 border-2 border-gray-200 rounded-lg text-sm font-medium"
                            >
                                Fermer
                            </button>
                            <button
                                onClick={payOverdueMonths}
                                className="px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700"
                            >
                                Payer ces mois
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div className="space-y-3">
                {subjects.map((subject) => {
                    const nextRow = subject.unpaid[0];
                    return (
                        <div key={subject.subjectKey} className="rounded-lg border border-gray-200 bg-white p-4 space-y-3">
                            <div className="flex items-center justify-between">
                                <p className="font-semibold text-gray-800">{subject.subjectLabel}</p>
                                {subject.overdue.length > 0 && (
                                    <span className="text-xs font-medium bg-orange-100 text-orange-700 px-2 py-1 rounded-full">
                                        {subject.overdue.length} mois en retard
                                    </span>
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-3 text-sm">
                                <div className="bg-green-50 rounded-lg px-3 py-2">
                                    <p className="text-xs text-gray-500">Dernier mois payé</p>
                                    <p className="font-semibold text-green-700">
                                        {subject.lastPaidMonth ? formatMonth(subject.lastPaidMonth) : 'Aucun'}
                                    </p>
                                </div>
                                <div className="bg-blue-50 rounded-lg px-3 py-2">
                                    <p className="text-xs text-gray-500">Mois à payer</p>
                                    <p className="font-semibold text-blue-700">
                                        {nextRow ? formatMonth(nextRow.month) : 'Tout est payé ✓'}
                                    </p>
                                </div>
                            </div>

                            {subject.unpaid.length > 0 && (
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                    {subject.unpaid.map((row) => {
                                        const key = cellKey(row.subjectKey, row.month);
                                        const isChecked = checked.has(key);
                                        const isOverdue = subject.overdue.includes(row);
                                        return (
                                            <label
                                                key={key}
                                                className={`flex items-center gap-2 px-3 py-2 rounded-lg border-2 text-sm cursor-pointer ${
                                                    isChecked
                                                        ? 'border-blue-500 bg-blue-50'
                                                        : isOverdue
                                                        ? 'border-orange-200 bg-orange-50'
                                                        : 'border-gray-200 hover:bg-gray-50'
                                                }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    onChange={() => toggleChecked(row)}
                                                    className="w-4 h-4"
                                                />
                                                <span className="flex-1">
                                                    {formatMonthShort(row.month)}
                                                    <span className="block text-xs text-gray-500">{remainingOf(row)} DH</span>
                                                </span>
                                            </label>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {checkedRows.length > 0 && (
                <div className="rounded-lg border-2 border-blue-200 bg-blue-50 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-700">
                            Montant total à payer ({checkedRows.length} mois)
                        </span>
                        <span className="text-xl font-bold text-blue-700">{totalDue} DH</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <label className="text-sm text-gray-600 whitespace-nowrap">Montant reçu</label>
                        <input
                            type="number"
                            value={customAmount !== '' ? customAmount : String(totalDue)}
                            onChange={(e) => setCustomAmount(e.target.value)}
                            className="flex-1 px-3 py-2 border-2 border-gray-200 rounded-lg text-sm bg-white"
                        />
                    </div>
                    {amountToPay < totalDue && (
                        <p className="text-xs text-gray-500">
                            Paiement partiel : le montant sera appliqué aux mois cochés, du plus ancien au plus récent.
                        </p>
                    )}
                </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
                <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                    className="px-3 py-2 border-2 border-gray-200 rounded-lg text-sm"
                >
                    <option value="Cash">Espèces</option>
                    <option value="Virement">Virement</option>
                    <option value="Chèque">Chèque</option>
                </select>
                <button
                    onClick={handleSubmit}
                    disabled={submitting || checkedRows.length === 0}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium disabled:opacity-50"
                >
                    {submitting ? 'Enregistrement...' : 'Enregistrer'}
                </button>
                <button
                    onClick={() => lastReceipt && printReceipt(lastReceipt)}
                    disabled={!lastReceipt}
                    title={lastReceipt ? undefined : 'Enregistrez un paiement pour activer l\'impression du reçu'}
                    className="px-4 py-2 border-2 border-gray-200 rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    Imprimer
                </button>
                {refreshing && <span className="text-xs text-gray-400">Mise à jour...</span>}
            </div>

            {formError && <p className="text-red-600 text-sm">{formError}</p>}
        </div>
    );
}
