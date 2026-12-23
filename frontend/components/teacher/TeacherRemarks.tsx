'use client';

import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import api from '@/lib/api';
import { TGroup, fmtDate, errMsg } from './types';

const KINDS = [
    { k: 'POSITIVE', label: '👍 Positive', cls: 'bg-green-50 text-green-700 border-green-200' },
    { k: 'NEUTRAL', label: '📝 Neutre', cls: 'bg-gray-50 text-gray-700 border-gray-200' },
    { k: 'WARNING', label: '⚠️ À surveiller', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
];

export default function TeacherRemarks({ groups }: { groups: TGroup[] }) {
    const [items, setItems] = useState<any[]>([]);
    const [form, setForm] = useState({ groupId: groups[0]?.id || '', studentId: '', kind: 'POSITIVE', text: '' });
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
    const group = groups.find(g => g.id === form.groupId);
    const allStudents = groups.flatMap(g => g.students);

    const load = () => api.get('/teacher-space/remarks').then(r => setItems(r.data.data || [])).catch(() => { });
    useEffect(() => { load(); }, []);

    const add = async (e: React.FormEvent) => {
        e.preventDefault(); setMsg(null);
        try {
            if (!form.studentId) throw new Error('Choisissez un élève');
            await api.post('/teacher-space/remarks', form);
            setForm(f => ({ ...f, text: '' })); setMsg({ ok: true, text: 'Remarque enregistrée (visible par les parents)' }); load();
        } catch (e: any) { setMsg({ ok: false, text: e.message && !e.response ? e.message : errMsg(e, "Échec de l'enregistrement") }); }
    };

    const remove = async (r: any) => { if (confirm('Supprimer cette remarque ?')) { await api.delete(`/teacher-space/remarks/${r.id}`); load(); } };

    if (!groups.length) return <p className="text-sm text-gray-500">Aucun groupe ne vous est attribué.</p>;

    return (
        <div className="space-y-4">
            <form onSubmit={add} className="rounded-3xl bg-white border p-4 space-y-3">
                <p className="font-bold text-gray-900">Nouvelle remarque</p>
                <select value={form.groupId} onChange={e => setForm({ ...form, groupId: e.target.value, studentId: '' })} className="w-full p-2.5 border rounded-xl bg-white">
                    {groups.map(g => <option key={g.id} value={g.id}>{g.subject} — {g.name}</option>)}
                </select>
                <select value={form.studentId} onChange={e => setForm({ ...form, studentId: e.target.value })} className="w-full p-2.5 border rounded-xl bg-white">
                    <option value="">Choisir l&apos;élève…</option>
                    {(group?.students || []).map(s => <option key={s.id} value={s.id}>{s.name} {s.surname}</option>)}
                </select>
                <div className="grid grid-cols-3 gap-2">
                    {KINDS.map(k => (
                        <button type="button" key={k.k} onClick={() => setForm({ ...form, kind: k.k })} className={`py-2 rounded-xl text-xs font-semibold border ${form.kind === k.k ? k.cls + ' ring-2 ring-offset-1 ring-sky-300' : 'bg-white text-gray-500'}`}>{k.label}</button>
                    ))}
                </div>
                <textarea value={form.text} onChange={e => setForm({ ...form, text: e.target.value })} rows={3} placeholder="Ex : Très bonne participation, devoirs faits avec soin." className="w-full p-2.5 border rounded-xl" />
                {msg && <p className={`text-sm ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.text}</p>}
                <button className="w-full py-3 rounded-xl bg-sky-600 text-white font-bold">Enregistrer</button>
            </form>
            <div className="space-y-2">
                {items.length === 0 && <p className="text-sm text-gray-500">Aucune remarque pour le moment.</p>}
                {items.map(r => {
                    const s = allStudents.find(x => x.id === r.studentId);
                    const k = KINDS.find(x => x.k === r.kind) || KINDS[1];
                    return (
                        <div key={r.id} className={`rounded-2xl border p-3 ${k.cls}`}>
                            <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-bold">{s ? `${s.name} ${s.surname}` : 'Élève'} <span className="font-normal text-xs opacity-75">· {fmtDate(r.createdAt)}</span></p>
                                <button onClick={() => remove(r)} className="p-1 opacity-70"><Trash2 size={14} /></button>
                            </div>
                            <p className="text-sm mt-1">{r.text}</p>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
