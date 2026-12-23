'use client';

import { useEffect, useState } from 'react';
import { Trash2, ChevronLeft, Save } from 'lucide-react';
import api from '@/lib/api';
import { TGroup, fmtDate, errMsg } from './types';

export default function TeacherExams({ groups }: { groups: TGroup[] }) {
    const [exams, setExams] = useState<any[]>([]);
    const [form, setForm] = useState({ groupId: groups[0]?.id || '', title: '', date: new Date().toISOString().slice(0, 10), maxScore: '20' });
    const [editing, setEditing] = useState<any | null>(null);
    const [grades, setGrades] = useState<Record<string, { score: string; comment: string }>>({});
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

    const load = () => api.get('/teacher-space/exams').then(r => setExams(r.data.data || [])).catch(() => { });
    useEffect(() => { load(); }, []);

    const create = async (e: React.FormEvent) => {
        e.preventDefault(); setMsg(null);
        try {
            const ex = (await api.post('/teacher-space/exams', { ...form, maxScore: Number(form.maxScore) })).data.data;
            setForm(f => ({ ...f, title: '' }));
            await load(); openGrades(ex);
        } catch (e: any) { setMsg({ ok: false, text: errMsg(e, 'Échec de la création') }); }
    };

    const openGrades = (ex: any) => {
        const g: Record<string, { score: string; comment: string }> = {};
        for (const [sid, v] of Object.entries((ex.grades || {}) as Record<string, any>)) g[sid] = { score: v?.score ?? '', comment: v?.comment || '' };
        setGrades(g); setEditing(ex); setMsg(null);
    };

    const save = async () => {
        try {
            const r = (await api.put(`/teacher-space/exams/${editing.id}/grades`, { grades })).data.data;
            setEditing(r); setMsg({ ok: true, text: `Notes enregistrées${r.average !== null ? ` · moyenne ${r.average}/${r.maxScore}` : ''}` }); load();
        } catch (e: any) { setMsg({ ok: false, text: errMsg(e, "Échec de l'enregistrement") }); }
    };

    const remove = async (ex: any) => { if (confirm(`Supprimer « ${ex.title} » et ses notes ?`)) { await api.delete(`/teacher-space/exams/${ex.id}`); load(); } };
    const group = (id: string) => groups.find(g => g.id === id);

    if (!groups.length) return <p className="text-sm text-gray-500">Aucun groupe ne vous est attribué.</p>;

    if (editing) {
        const g = group(editing.groupId);
        return (
            <div className="space-y-3">
                <button onClick={() => setEditing(null)} className="flex items-center gap-1 text-sm font-semibold text-sky-700"><ChevronLeft size={16} /> Contrôles</button>
                <div className="rounded-3xl bg-white border p-4">
                    <p className="font-bold text-gray-900">{editing.title}</p>
                    <p className="text-xs text-gray-500">{g?.subject} · {g?.name} · {fmtDate(editing.date)} · sur {editing.maxScore}</p>
                    <div className="mt-3 divide-y">
                        {(g?.students || []).map(s => (
                            <div key={s.id} className="py-2.5 space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-sm font-medium text-gray-800">{s.name} {s.surname}</span>
                                    <input type="number" step="0.25" min={0} max={editing.maxScore} inputMode="decimal"
                                        value={grades[s.id]?.score ?? ''} onChange={e => setGrades(p => ({ ...p, [s.id]: { score: e.target.value, comment: p[s.id]?.comment || '' } }))}
                                        className="w-20 p-2 border rounded-lg text-center font-bold" placeholder={`/${editing.maxScore}`} />
                                </div>
                                <input value={grades[s.id]?.comment ?? ''} onChange={e => setGrades(p => ({ ...p, [s.id]: { score: p[s.id]?.score ?? '', comment: e.target.value } }))}
                                    className="w-full p-2 border rounded-lg text-xs" placeholder="Commentaire (optionnel)" />
                            </div>
                        ))}
                    </div>
                    {msg && <p className={`mt-2 text-sm ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.text}</p>}
                    <button onClick={save} className="mt-3 w-full py-3 rounded-xl bg-sky-600 text-white font-bold flex items-center justify-center gap-2"><Save size={18} /> Enregistrer les notes</button>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <form onSubmit={create} className="rounded-3xl bg-white border p-4 space-y-3">
                <p className="font-bold text-gray-900">Nouveau contrôle</p>
                <select value={form.groupId} onChange={e => setForm({ ...form, groupId: e.target.value })} className="w-full p-2.5 border rounded-xl bg-white">
                    {groups.map(g => <option key={g.id} value={g.id}>{g.subject} — {g.name}</option>)}
                </select>
                <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Titre (ex : Contrôle n°1)" className="w-full p-2.5 border rounded-xl" />
                <div className="grid grid-cols-2 gap-2">
                    <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className="p-2.5 border rounded-xl" />
                    <input type="number" min={1} value={form.maxScore} onChange={e => setForm({ ...form, maxScore: e.target.value })} className="p-2.5 border rounded-xl" placeholder="Note sur" />
                </div>
                {msg && !editing && <p className="text-sm text-red-600">{msg.text}</p>}
                <button className="w-full py-3 rounded-xl bg-sky-600 text-white font-bold">Créer et saisir les notes</button>
            </form>
            <div className="space-y-2">
                {exams.length === 0 && <p className="text-sm text-gray-500">Aucun contrôle pour le moment.</p>}
                {exams.map(ex => {
                    const g = group(ex.groupId);
                    const graded = Object.values(ex.grades || {}).filter((v: any) => typeof v?.score === 'number').length;
                    return (
                        <div key={ex.id} className="flex items-center gap-3 rounded-2xl bg-white border p-3">
                            <button onClick={() => openGrades(ex)} className="flex-1 min-w-0 text-left">
                                <p className="font-semibold text-gray-900 truncate">{ex.title}</p>
                                <p className="text-xs text-gray-500 truncate">{g?.subject} · {fmtDate(ex.date)} · {graded}/{g?.students.length || 0} noté(s){ex.average !== null ? ` · moy. ${ex.average}/${ex.maxScore}` : ''}</p>
                            </button>
                            <button onClick={() => remove(ex)} className="p-2 text-red-600"><Trash2 size={16} /></button>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
