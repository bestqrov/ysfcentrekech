'use client';

import { useEffect, useMemo, useState } from 'react';
import { X, Search, Edit, Trash2, Save, Loader2, ArrowRight, Wallet } from 'lucide-react';
import StudentGroupModal from '@/components/StudentGroupModal';
import { loadFormationGroups, groupsOfFormation, groupOfStudent, addToGroup, removeFromGroup } from '@/lib/formationGroups';
import api from '@/lib/api';
import { InstallmentPaymentModal } from './InstallmentPayment';
import { MAX_INSTALLMENTS, dh } from '@/lib/installments';
import DeleteWithMoneyDialog from '@/components/DeleteWithMoneyDialog';
import RemovedWithMoney from '@/components/RemovedWithMoney';
import LostTrainings from './LostTrainings';
import { formationsService, Formation } from '@/lib/services/formations';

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
    student?: { id: string; name: string; surname: string; phone?: string };
}

interface Props {
    open: boolean;
    onClose: () => void;
    onChanged: () => void;          // refresh the dashboard stats after an edit/delete
    initialEditId?: string | null;  // open directly on one inscription
}

const fullName = (s?: InscriptionRow['student']) =>
    `${s?.name || ''} ${s?.surname && s.surname !== '.' ? s.surname : ''}`.trim() || 'Inconnu';

// Deletes a formation inscription. The trainee was created only for this training, so the
// student is removed too when nothing else is attached (no other inscription, no soutien subject).
// removeMoney also takes what was paid for it out of the accounts.
export async function deleteFormationInscription(inscriptionId: string, studentId: string, removeMoney: boolean) {
    await api.delete(`/inscriptions/${inscriptionId}`, { params: removeMoney ? { money: 'remove' } : undefined });
    try {
        const st = (await api.get(`/students/${studentId}`)).data?.data;
        const hasSubjects = st?.subjects && Object.keys(st.subjects).length > 0;
        if (st && !(st.inscriptions || []).length && !hasSubjects) await api.delete(`/students/${studentId}`);
    } catch { /* student already gone or not readable: ignore */ }
}

export interface DeletableInscription { id: string; studentId: string; category: string; student?: InscriptionRow['student'] }

export function DeleteInscriptionDialog({ row, onClose, onDeleted }: { row: DeletableInscription; onClose: () => void; onDeleted: () => void }) {
    return <DeleteWithMoneyDialog title="Supprimer l'inscription ?" name={`${fullName(row.student)} · ${row.category}`}
        getMoney={async () => (await api.get(`/inscriptions/${row.id}/money`)).data.data.amount}
        onConfirm={async removeMoney => { await deleteFormationInscription(row.id, row.studentId, removeMoney); onDeleted(); }}
        onClose={onClose} />;
}

export default function FormationInscriptionsManager({ open, onClose, onChanged, initialEditId }: Props) {
    const [rows, setRows] = useState<InscriptionRow[]>([]);
    const [formations, setFormations] = useState<Formation[]>([]);
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState('');
    const [editing, setEditing] = useState<InscriptionRow | null>(null);
    const [form, setForm] = useState({ fullName: '', phone: '', category: '', amount: '', date: '', note: '', groupId: '', installments: '' });
    const [paying, setPaying] = useState<InscriptionRow | null>(null);
    const [groups, setGroups] = useState<any[]>([]); // Formation Pro groups
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [deleting, setDeleting] = useState<InscriptionRow | null>(null);
    const [assigning, setAssigning] = useState<any>(null); // { student, formation }

    const load = async () => {
        setLoading(true);
        try {
            const [insRes, fList, gList] = await Promise.all([api.get('/inscriptions'), formationsService.getAll(), loadFormationGroups().catch(() => [])]);
            setGroups(gList);
            const list: InscriptionRow[] = (insRes.data?.data || []).filter((i: any) => i.type === 'FORMATION');
            setRows(list);
            setFormations(Array.isArray(fList) ? fList : (fList as any)?.data || []);
            return list;
        } catch (e: any) {
            setError(e?.response?.data?.message || 'Impossible de charger les inscriptions');
            return [];
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!open) return;
        setError('');
        load().then(list => {
            const target = initialEditId ? list.find(r => r.id === initialEditId) : null;
            if (target) startEdit(target);
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, initialEditId]);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return rows;
        return rows.filter(r => `${fullName(r.student)} ${r.student?.phone || ''} ${r.category}`.toLowerCase().includes(q));
    }, [rows, search]);

    const startEdit = (r: InscriptionRow) => {
        setEditing(r);
        setForm({
            fullName: fullName(r.student),
            phone: r.student?.phone || '',
            category: r.category,
            amount: String(r.amount ?? ''),
            date: (r.date || r.createdAt || '').slice(0, 10),
            note: r.note || '',
            installments: r.installments ? String(r.installments) : '',
            // current formation group of the trainee (for this formation if possible)
            groupId: (groupOfStudent(groupsOfFormation(groups, { name: r.category }), r.studentId) || groupOfStudent(groups, r.studentId))?.id || '',
        });
    };

    const save = async () => {
        if (!editing) return;
        if (!form.fullName.trim()) { setError('Le nom est requis'); return; }
        setSaving(true);
        setError('');
        try {
            const [name, ...rest] = form.fullName.trim().split(/\s+/);
            await api.put(`/students/${editing.studentId}`, { name, surname: rest.join(' ') || '.', phone: form.phone.trim() });
            await api.put(`/inscriptions/${editing.id}`, {
                type: 'FORMATION',
                category: form.category,
                amount: parseFloat(form.amount) || 0,
                date: form.date || undefined,
                note: form.note,
                ...(editing.installments ? { installments: Number(form.installments) } : {}),
            });
            // Formation group: move the trainee to the chosen one (or out of his group)
            const current = groupOfStudent(groupsOfFormation(groups, { name: editing.category }), editing.studentId)
                || groupOfStudent(groupsOfFormation(groups, { name: form.category }), editing.studentId);
            if ((current?.id || '') !== form.groupId) {
                if (current) await removeFromGroup(current, editing.studentId);
                const target = groups.find(g => g.id === form.groupId);
                if (target) await addToGroup(target, editing.studentId);
            }
            setEditing(null);
            await load();
            onChanged();
        } catch (e: any) {
            setError(e?.response?.data?.message || e?.response?.data?.error || "Échec de l'enregistrement");
        } finally {
            setSaving(false);
        }
    };

    if (!open) return null;

    return (
        <div className="sheet fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
                <div className="flex items-center justify-between p-5 border-b">
                    <h2 className="text-lg font-bold text-gray-900">Inscriptions Formation Pro ({rows.length})</h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={22} /></button>
                </div>

                {error && <div className="mx-5 mt-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}

                {editing ? (
                    <div className="p-5 space-y-4 overflow-y-auto">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <label className="text-sm font-semibold text-gray-700">Nom complet
                                <input className="mt-1 w-full p-2.5 border rounded-lg" value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} />
                            </label>
                            <label className="text-sm font-semibold text-gray-700">Téléphone
                                <input className="mt-1 w-full p-2.5 border rounded-lg" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
                            </label>
                            <label className="text-sm font-semibold text-gray-700">Formation
                                <select
                                    className="mt-1 w-full p-2.5 border rounded-lg bg-white"
                                    value={form.category}
                                    onChange={e => {
                                        const f = formations.find(x => x.name === e.target.value);
                                        setForm({ ...form, category: e.target.value, amount: f ? String(f.price) : form.amount });
                                    }}
                                >
                                    {!formations.some(f => f.name === form.category) && <option value={form.category}>{form.category}</option>}
                                    {formations.map(f => <option key={f.id} value={f.name}>{f.name}</option>)}
                                </select>
                            </label>
                            <label className="text-sm font-semibold text-gray-700">Montant (DH)
                                <input type="number" className="mt-1 w-full p-2.5 border rounded-lg" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} />
                                {editing.installments && <span className="block mt-1 text-xs font-normal text-gray-500">Prix total ; déjà payé : {dh(editing.amountPaid)}</span>}
                            </label>
                            {editing.installments && (
                                <label className="text-sm font-semibold text-gray-700">Nombre de mois
                                    <input type="number" min="2" max={MAX_INSTALLMENTS} className="mt-1 w-full p-2.5 border rounded-lg" value={form.installments} onChange={e => setForm({ ...form, installments: e.target.value })} />
                                </label>
                            )}
                            <label className="text-sm font-semibold text-gray-700">Date
                                <input type="date" className="mt-1 w-full p-2.5 border rounded-lg" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} />
                            </label>
                            <label className="text-sm font-semibold text-gray-700">Note
                                <input className="mt-1 w-full p-2.5 border rounded-lg" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} />
                            </label>
                            <label className="text-sm font-semibold text-gray-700 sm:col-span-2">Groupe de formation
                                <select className="mt-1 w-full p-2.5 border rounded-lg bg-white" value={form.groupId} onChange={e => setForm({ ...form, groupId: e.target.value })}>
                                    <option value="">— Aucun groupe —</option>
                                    {groupsOfFormation(groups, { name: form.category }).length > 0 && (
                                        <optgroup label={`Groupes de « ${form.category} »`}>
                                            {groupsOfFormation(groups, { name: form.category }).map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                                        </optgroup>
                                    )}
                                    {groups.filter(g => !groupsOfFormation(groups, { name: form.category }).includes(g)).length > 0 && (
                                        <optgroup label="Autres groupes de formation">
                                            {groups.filter(g => !groupsOfFormation(groups, { name: form.category }).includes(g)).map(g => <option key={g.id} value={g.id}>{g.name}{g.formation?.name ? ` — ${g.formation.name}` : ''}</option>)}
                                        </optgroup>
                                    )}
                                </select>
                                {groups.length === 0 && <span className="block mt-1 text-xs font-normal text-amber-700">Aucun groupe de formation : créez-le dans Formation Pro › Groupes de formation.</span>}
                            </label>
                        </div>
                        <div className="flex justify-end gap-3 pt-2">
                            <button onClick={() => setEditing(null)} className="px-4 py-2 rounded-lg border text-gray-700 hover:bg-gray-50">Annuler</button>
                            <button onClick={save} disabled={saving} className="px-5 py-2 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 flex items-center gap-2 disabled:opacity-60">
                                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Enregistrer
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="p-5 pb-3">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                <input className="w-full pl-10 pr-3 py-2.5 border rounded-lg" placeholder="Rechercher par nom, téléphone ou formation..." value={search} onChange={e => setSearch(e.target.value)} />
                            </div>
                        </div>
                        <div className="px-5 pb-5 overflow-y-auto space-y-2">
                            <LostTrainings refresh={rows} onRestored={() => { load(); onChanged(); }} />
                            <RemovedWithMoney kind="FORMATION" refresh={rows} onChanged={onChanged} />
                            {loading ? (
                                <p className="text-center text-gray-500 py-8">Chargement...</p>
                            ) : filtered.length === 0 ? (
                                <p className="text-center text-gray-500 py-8">Aucune inscription trouvée</p>
                            ) : filtered.map(r => (
                                <div key={r.id} className="flex phone:flex-wrap items-center justify-between gap-3 p-3 bg-gray-50 rounded-xl hover:bg-gray-100">
                                    <div className="min-w-0">
                                        <p className="font-semibold text-gray-800 truncate">{fullName(r.student)}</p>
                                        <p className="text-sm text-gray-500 truncate">
                                            {r.category} · {new Date(r.date || r.createdAt).toLocaleDateString('fr-FR')}{r.student?.phone ? ` · ${r.student.phone}` : ''}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2 phone:gap-0.5 shrink-0 phone:w-full">
                                        <span className="text-right mr-2 phone:text-left phone:mr-auto">
                                            <span className="block font-bold text-gray-800 whitespace-nowrap">{dh(r.amountPaid)}</span>
                                            {r.remaining > 0 && <span className="block text-xs text-orange-700 whitespace-nowrap">Reste {dh(r.remaining)}</span>}
                                        </span>
                                        {r.remaining > 0 && <button onClick={() => setPaying(r)} title="Encaisser" className="p-2 text-green-700 hover:bg-green-100 rounded-lg"><Wallet size={16} /></button>}
                                        <button onClick={() => setAssigning({ student: r.student, formation: r.category })} title="Ajouter à un groupe de formation"
                                            className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg ${(r.student as any)?.groupIds?.length ? 'bg-emerald-50 text-emerald-700' : 'bg-blue-50 text-blue-700'}`}>
                                            {(r.student as any)?.groupIds?.length ? `✓ ${(r.student as any).groupIds.length}` : 'Groupe'} <ArrowRight size={13} />
                                        </button>
                                        <button onClick={() => startEdit(r)} title="Modifier" className="p-2 text-blue-600 hover:bg-blue-100 rounded-lg"><Edit size={16} /></button>
                                        <button onClick={() => setDeleting(r)} title="Supprimer" className="p-2 text-red-600 hover:bg-red-100 rounded-lg"><Trash2 size={16} /></button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </div>
            {paying && <InstallmentPaymentModal inscriptionId={paying.id} studentName={fullName(paying.student)} onClose={() => setPaying(null)} onPaid={() => { load(); onChanged(); }} />}
            {deleting && <DeleteInscriptionDialog row={deleting} onClose={() => setDeleting(null)} onDeleted={() => { load(); onChanged(); }} />}
            <StudentGroupModal isOpen={!!assigning} onClose={() => setAssigning(null)} student={assigning?.student} formation={assigning?.formation} onAssigned={() => load()} />
        </div>
    );
}
