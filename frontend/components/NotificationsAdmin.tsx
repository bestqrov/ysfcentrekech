'use client';

import { useEffect, useState } from 'react';
import { Send, Trash2, Bell } from 'lucide-react';
import api from '@/lib/api';
import { groupsService } from '@/lib/services/groups';

const AUDIENCES = [
    { k: 'ALL', label: 'Tout le monde' },
    { k: 'PARENTS', label: 'Parents / élèves' },
    { k: 'TEACHERS', label: 'Professeurs' },
];

// Administration notifications: shown on teachers' dashboards and on student / family pages
export default function NotificationsAdmin() {
    const [items, setItems] = useState<any[]>([]);
    const [groups, setGroups] = useState<any[]>([]);
    const [form, setForm] = useState({ title: '', message: '', audience: 'ALL', groupId: '' });
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

    const load = () => api.get('/announcements').then(r => setItems(r.data.data || [])).catch(() => { });
    useEffect(() => { load(); groupsService.getAll().then(g => setGroups(g || [])).catch(() => { }); }, []);

    const send = async (e: React.FormEvent) => {
        e.preventDefault(); setMsg(null);
        try {
            await api.post('/announcements', { ...form, groupId: form.groupId || null });
            setForm({ title: '', message: '', audience: form.audience, groupId: '' });
            setMsg({ ok: true, text: 'Notification envoyée' }); load();
        } catch (e: any) { setMsg({ ok: false, text: e?.response?.data?.error || "Échec de l'envoi" }); }
    };

    const remove = async (a: any) => { if (confirm(`Supprimer « ${a.title} » ?`)) { await api.delete(`/announcements/${a.id}`); load(); } };
    const audienceLabel = (k: string) => AUDIENCES.find(a => a.k === k)?.label || k;
    const groupName = (id?: string | null) => groups.find(g => g.id === id)?.name;

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2"><Bell /> Notifications</h1>
                <p className="text-gray-500 text-sm">Messages affichés sur le tableau de bord des professeurs et sur les pages élèves / familles.</p>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <form onSubmit={send} className="bg-white rounded-2xl border p-5 space-y-3 h-fit">
                    <p className="font-bold text-gray-900">Nouvelle notification</p>
                    <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Titre (ex : Réunion des parents)" className="w-full p-2.5 border rounded-xl" />
                    <textarea value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} rows={4} placeholder="Message…" className="w-full p-2.5 border rounded-xl" />
                    <div className="grid grid-cols-3 gap-2">
                        {AUDIENCES.map(a => (
                            <button type="button" key={a.k} onClick={() => setForm({ ...form, audience: a.k })} className={`py-2 rounded-xl text-sm font-semibold border ${form.audience === a.k ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-600'}`}>{a.label}</button>
                        ))}
                    </div>
                    <select value={form.groupId} onChange={e => setForm({ ...form, groupId: e.target.value })} className="w-full p-2.5 border rounded-xl bg-white">
                        <option value="">Tous les groupes</option>
                        {groups.map(g => <option key={g.id} value={g.id}>Seulement : {g.name}</option>)}
                    </select>
                    {msg && <p className={`text-sm ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.text}</p>}
                    <button className="w-full py-3 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center gap-2"><Send size={18} /> Envoyer</button>
                </form>
                <div className="space-y-2">
                    {items.length === 0 && <p className="text-sm text-gray-500">Aucune notification envoyée.</p>}
                    {items.map(a => (
                        <div key={a.id} className="bg-white rounded-2xl border p-4">
                            <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <p className="font-bold text-gray-900">{a.title}</p>
                                    <p className="text-xs text-gray-500">{audienceLabel(a.audience)}{a.groupId ? ` · ${groupName(a.groupId) || 'un groupe'}` : ''} · {new Date(a.createdAt).toLocaleDateString('fr-FR')}{a.authorName ? ` · ${a.authorName}` : ''}</p>
                                </div>
                                <button onClick={() => remove(a)} className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"><Trash2 size={16} /></button>
                            </div>
                            <p className="text-sm text-gray-700 mt-2 whitespace-pre-line">{a.message}</p>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
