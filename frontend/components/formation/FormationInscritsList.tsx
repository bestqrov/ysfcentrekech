'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search, Users, DollarSign, BookOpen, Loader2, ArrowRight, Clock, Wallet } from 'lucide-react';
import StudentGroupModal from '@/components/StudentGroupModal';
import api from '@/lib/api';
import { InstallmentPaymentModal } from './InstallmentPayment';
import LostTrainings from './LostTrainings';
import { dh } from '@/lib/installments';

interface InscriptionRow {
    id: string;
    studentId: string;
    category: string;
    amount: number;
    installments?: number | null; // paid over this many months
    amountPaid: number;
    remaining: number;
    date: string;
    note?: string;
    createdAt: string;
    student?: { id: string; name: string; surname: string; phone?: string; cin?: string };
}

const fullName = (s?: InscriptionRow['student']) =>
    `${s?.name || ''} ${s?.surname && s.surname !== '.' ? s.surname : ''}`.trim() || 'Inconnu';

// Formation Pro trainees: what they paid, what is left, and the button to receive it.
export default function FormationInscritsList() {
    const [rows, setRows] = useState<InscriptionRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [formation, setFormation] = useState('');
    const [assigning, setAssigning] = useState<any>(null); // { student, formation }
    const [paying, setPaying] = useState<InscriptionRow | null>(null);
    const [reload, setReload] = useState(0);

    useEffect(() => {
        api.get('/inscriptions')
            .then(res => setRows((res.data?.data || []).filter((i: any) => i.type === 'FORMATION')))
            .catch(e => setError(e?.response?.data?.message || 'Impossible de charger les inscriptions'))
            .finally(() => setLoading(false));
    }, [reload]);

    const formations = useMemo(() => Array.from(new Set(rows.map(r => r.category))).sort(), [rows]);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return rows.filter(r =>
            (!formation || r.category === formation) &&
            (!q || `${fullName(r.student)} ${r.student?.phone || ''} ${r.student?.cin || ''} ${r.category}`.toLowerCase().includes(q))
        );
    }, [rows, search, formation]);

    const total = filtered.reduce((t, r) => t + (Number(r.amountPaid) || 0), 0);
    const left = filtered.reduce((t, r) => t + (Number(r.remaining) || 0), 0);
    const trainees = new Set(filtered.map(r => r.studentId)).size;

    if (loading) {
        return <div className="flex justify-center py-16 text-gray-500"><Loader2 className="animate-spin" /></div>;
    }

    return (
        <div className="space-y-6">
            {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}
            <LostTrainings refresh={reload} onRestored={() => setReload(n => n + 1)} />

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 phone:gap-3">
                {[
                    { label: 'Inscrits', value: trainees, icon: Users, color: 'text-purple-600 bg-purple-50' },
                    { label: 'Inscriptions', value: filtered.length, icon: BookOpen, color: 'text-blue-600 bg-blue-50' },
                    { label: 'Total payé', value: `${total.toLocaleString('fr-FR')} DH`, icon: DollarSign, color: 'text-green-600 bg-green-50' },
                    { label: 'Reste à payer', value: dh(left), icon: Clock, color: 'text-orange-600 bg-orange-50' },
                ].map(c => (
                    <div key={c.label} className="bg-white p-5 phone:p-3 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4 phone:gap-2">
                        <div className={`p-3 phone:p-2 rounded-xl ${c.color}`}><c.icon size={22} /></div>
                        <div>
                            <p className="text-sm text-gray-500">{c.label}</p>
                            <p className="text-xl phone:text-base font-bold text-gray-800">{c.value}</p>
                        </div>
                    </div>
                ))}
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
                <div className="p-4 flex flex-col sm:flex-row gap-3 border-b">
                    <div className="relative flex-1">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Rechercher (nom, téléphone, CIN...)"
                            className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:border-purple-500"
                        />
                    </div>
                    <select
                        value={formation}
                        onChange={e => setFormation(e.target.value)}
                        className="px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:border-purple-500"
                    >
                        <option value="">Toutes les formations</option>
                        {formations.map(f => <option key={f} value={f}>{f}</option>)}
                    </select>
                </div>

                <div className="overflow-x-auto">
                    <table className="table-cards w-full text-sm">
                        <thead className="bg-gray-50 text-gray-500 text-left">
                            <tr>
                                <th className="px-4 py-3 font-semibold">Nom</th>
                                <th className="px-4 py-3 font-semibold">Téléphone</th>
                                <th className="px-4 py-3 font-semibold">Formation</th>
                                <th className="px-4 py-3 font-semibold">Date</th>
                                <th className="px-4 py-3 font-semibold text-right">Montant payé</th>
                                <th className="px-4 py-3 font-semibold">Statut</th>
                                <th className="px-4 py-3 font-semibold">Groupe</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {filtered.length === 0 ? (
                                <tr><td colSpan={7} className="px-4 py-10 text-center text-gray-500">Aucune inscription</td></tr>
                            ) : filtered.map(r => (
                                <tr key={r.id} className="hover:bg-gray-50">
                                    <td data-title className="px-4 py-3 font-medium text-gray-800">{fullName(r.student)}</td>
                                    <td data-label="Téléphone" className="px-4 py-3 text-gray-600">{r.student?.phone || '—'}</td>
                                    <td data-label="Formation" className="px-4 py-3 text-gray-600">{r.category}</td>
                                    <td data-label="Date" className="px-4 py-3 text-gray-600">{new Date(r.date || r.createdAt).toLocaleDateString('fr-FR')}</td>
                                    <td data-label="Montant payé" className="px-4 py-3 text-right font-semibold text-gray-800">
                                        <div>
                                            {dh(r.amountPaid)}
                                            {!!r.installments && <span className="block text-xs font-normal text-gray-500 whitespace-nowrap">sur {dh(r.amount)}, {r.installments} mois</span>}
                                        </div>
                                    </td>
                                    <td data-label="Statut" className="px-4 py-3">
                                        {r.remaining > 0
                                            ? <button onClick={() => setPaying(r)} className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-orange-50 text-orange-700 hover:bg-orange-100 whitespace-nowrap" title="Encaisser"><Wallet size={13} /> Reste {dh(r.remaining)}</button>
                                            : Number(r.amount) > 0
                                            ? <span className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded-full">Payé</span>
                                            : <span className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded-full">Gratuit</span>}
                                    </td>
                                    <td data-label="Groupe" className="px-4 py-3">
                                        <button onClick={() => setAssigning({ student: r.student, formation: r.category })}
                                            className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg ${(r.student as any)?.groupIds?.length ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' : 'bg-blue-50 text-blue-700 hover:bg-blue-100'}`}
                                            title="Ajouter à un groupe de formation">
                                            {(r.student as any)?.groupIds?.length ? `✓ ${(r.student as any).groupIds.length} groupe${(r.student as any).groupIds.length > 1 ? 's' : ''}` : 'Assigner'} <ArrowRight size={13} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
            {paying && <InstallmentPaymentModal inscriptionId={paying.id} studentName={fullName(paying.student)} onClose={() => setPaying(null)} onPaid={() => setReload(n => n + 1)} />}
            <StudentGroupModal isOpen={!!assigning} onClose={() => setAssigning(null)} student={assigning?.student} formation={assigning?.formation} onAssigned={() => setReload(n => n + 1)} />
        </div>
    );
}
