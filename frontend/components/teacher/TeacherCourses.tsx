'use client';

import { useEffect, useState } from 'react';
import { FileText, Link2, Trash2, Upload, ExternalLink } from 'lucide-react';
import api from '@/lib/api';
import { TGroup, fmtDate, errMsg } from './types';

const readFile = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(f); });

export default function TeacherCourses({ groups }: { groups: TGroup[] }) {
    const [items, setItems] = useState<any[]>([]);
    const [form, setForm] = useState({ groupId: groups[0]?.id || '', title: '', description: '', kind: 'FILE', url: '' });
    const [file, setFile] = useState<File | null>(null);
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

    const load = () => api.get('/teacher-space/materials').then(r => setItems(r.data.data || [])).catch(() => { });
    useEffect(() => { load(); }, []);

    const add = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true); setMsg(null);
        try {
            const body: any = { ...form };
            if (form.kind === 'FILE') {
                if (!file) throw new Error('Choisissez un fichier');
                if (file.size > 5 * 1024 * 1024) throw new Error('Fichier trop volumineux (5 Mo maximum)');
                body.fileData = await readFile(file); body.fileName = file.name; body.mimeType = file.type;
            }
            await api.post('/teacher-space/materials', body);
            setForm(f => ({ ...f, title: '', description: '', url: '' })); setFile(null);
            setMsg({ ok: true, text: 'Cours partagé avec le groupe' });
            load();
        } catch (e: any) { setMsg({ ok: false, text: e.message && !e.response ? e.message : errMsg(e, "Échec de l'ajout") }); }
        finally { setBusy(false); }
    };

    const open = async (m: any) => {
        if (m.kind === 'LINK') { window.open(m.url, '_blank', 'noopener'); return; }
        const r = await api.get(`/teacher-space/materials/${m.id}/file`, { responseType: 'blob' });
        window.open(URL.createObjectURL(r.data), '_blank');
    };

    const remove = async (m: any) => {
        if (!confirm(`Supprimer « ${m.title} » ?`)) return;
        await api.delete(`/teacher-space/materials/${m.id}`); load();
    };

    const groupName = (id: string) => groups.find(g => g.id === id)?.subject || '';

    if (!groups.length) return <p className="text-sm text-gray-500">Aucun groupe ne vous est attribué.</p>;

    return (
        <div className="space-y-4">
            <form onSubmit={add} className="rounded-3xl bg-white border p-4 space-y-3">
                <p className="font-bold text-gray-900">Partager un cours</p>
                <select value={form.groupId} onChange={e => setForm({ ...form, groupId: e.target.value })} className="w-full p-2.5 border rounded-xl bg-white">
                    {groups.map(g => <option key={g.id} value={g.id}>{g.subject} — {g.name}</option>)}
                </select>
                <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Titre (ex : Chapitre 2 — Les fonctions)" className="w-full p-2.5 border rounded-xl" />
                <div className="grid grid-cols-2 gap-2">
                    {[['FILE', 'Fichier (PDF, image…)'], ['LINK', 'Lien (YouTube, Drive…)']].map(([k, l]) => (
                        <button type="button" key={k} onClick={() => setForm({ ...form, kind: k })} className={`py-2 rounded-xl text-sm font-semibold border ${form.kind === k ? 'bg-sky-600 text-white border-sky-600' : 'bg-white text-gray-600'}`}>{l}</button>
                    ))}
                </div>
                {form.kind === 'FILE'
                    ? <label className="flex items-center gap-2 p-3 border-2 border-dashed rounded-xl text-sm text-gray-600 cursor-pointer"><Upload size={18} /> {file ? file.name : 'Choisir un fichier (5 Mo max)'}<input type="file" className="hidden" onChange={e => setFile(e.target.files?.[0] || null)} /></label>
                    : <input value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} placeholder="https://…" className="w-full p-2.5 border rounded-xl" />}
                <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Description (optionnel)" rows={2} className="w-full p-2.5 border rounded-xl" />
                {msg && <p className={`text-sm ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.text}</p>}
                <button disabled={busy} className="w-full py-3 rounded-xl bg-sky-600 text-white font-bold disabled:opacity-60">{busy ? 'Envoi…' : 'Partager'}</button>
            </form>

            <div className="space-y-2">
                {items.length === 0 && <p className="text-sm text-gray-500">Aucun cours partagé pour le moment.</p>}
                {items.map(m => (
                    <div key={m.id} className="flex items-center gap-3 rounded-2xl bg-white border p-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${m.kind === 'FILE' ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'}`}>{m.kind === 'FILE' ? <FileText size={20} /> : <Link2 size={20} />}</div>
                        <button onClick={() => open(m)} className="flex-1 min-w-0 text-left">
                            <p className="font-semibold text-gray-900 truncate">{m.title}</p>
                            <p className="text-xs text-gray-500 truncate">{groupName(m.groupId)} · {fmtDate(m.createdAt)}{m.fileName ? ` · ${m.fileName}` : ''}</p>
                        </button>
                        <button onClick={() => open(m)} className="p-2 text-gray-500"><ExternalLink size={16} /></button>
                        <button onClick={() => remove(m)} className="p-2 text-red-600"><Trash2 size={16} /></button>
                    </div>
                ))}
            </div>
        </div>
    );
}
