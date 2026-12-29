'use client';

import { createPortal } from 'react-dom';
import { useState } from 'react';
import { KeyRound, X, Eye, EyeOff, Loader2, ShieldAlert } from 'lucide-react';
import api from '@/lib/api';
import { TEACHER_SECTIONS, DEFAULT_TEACHER_PERMISSIONS } from '@/lib/teacherPermissions';

// Admin: create / update / remove the login of a teacher (role TEACHER) and
// choose which sections of the teacher space he can use
export default function TeacherAccessButton({ teacherId, name, email: defaultEmail }: { teacherId: string; name: string; email?: string | null }) {
    const [open, setOpen] = useState(false);
    const [account, setAccount] = useState<{ email: string; permissions?: string[] } | null>(null);
    const [permissions, setPermissions] = useState<string[]>(DEFAULT_TEACHER_PERMISSIONS);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [show, setShow] = useState(false);
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

    const openModal = async () => {
        setOpen(true); setMsg(null); setPassword(''); setShow(false);
        try {
            const acc = (await api.get(`/teacher-access/${teacherId}`)).data.data;
            setAccount(acc);
            setEmail(acc?.email || defaultEmail || '');
            setPermissions(acc?.permissions || DEFAULT_TEACHER_PERMISSIONS);
        } catch { setAccount(null); setEmail(defaultEmail || ''); setPermissions(DEFAULT_TEACHER_PERMISSIONS); }
    };

    const save = async () => {
        setBusy(true); setMsg(null);
        try {
            const res = await api.put(`/teacher-access/${teacherId}`, { email, password, permissions });
            setAccount(res.data.data);
            setPassword('');
            setMsg({ ok: true, text: account ? 'Accès et permissions mis à jour' : 'Accès créé : le professeur peut se connecter' });
        } catch (e: any) {
            setMsg({ ok: false, text: e?.response?.data?.error || "Échec de l'enregistrement" });
        } finally { setBusy(false); }
    };

    const remove = async () => {
        if (!confirm(`Supprimer l'accès de ${name} ?`)) return;
        setBusy(true);
        try { await api.delete(`/teacher-access/${teacherId}`); setAccount(null); setMsg({ ok: true, text: 'Accès supprimé' }); }
        catch { setMsg({ ok: false, text: 'Échec de la suppression' }); }
        finally { setBusy(false); }
    };

    return (
        <>
            <button type="button" onClick={openModal} title="Accès professeur (connexion)" className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg"><KeyRound size={16} /></button>
            {open && typeof document !== 'undefined' && createPortal(
                <div className="sheet fixed inset-0 bg-black/50 z-[80] flex items-center justify-center p-4" onClick={() => setOpen(false)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto p-5" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between mb-2">
                            <h3 className="text-lg font-bold text-gray-900">Accès de {name}</h3>
                            <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
                        </div>
                        <p className="text-sm text-gray-500 mb-4">
                            Le professeur se connecte avec cet email à son espace (ses groupes uniquement). Il ne voit jamais les paiements des élèves.
                        </p>
                        <p className={`text-xs font-semibold mb-3 ${account ? 'text-green-700' : 'text-gray-500'}`}>{account ? `✓ Accès actif (${account.email})` : 'Aucun accès pour le moment'}</p>
                        <div className="space-y-3">
                            <label className="block text-sm font-semibold text-gray-700">Email (identifiant)
                                <input className="mt-1 w-full p-2.5 border rounded-lg" value={email} onChange={e => setEmail(e.target.value)} placeholder="prof@exemple.com" />
                            </label>
                            <label className="block text-sm font-semibold text-gray-700">{account ? 'Nouveau mot de passe (laisser vide pour garder)' : 'Mot de passe'}
                                <div className="mt-1 relative">
                                    <input type={show ? 'text' : 'password'} className="w-full p-2.5 pr-10 border rounded-lg" value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" />
                                    <button type="button" onClick={() => setShow(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                                </div>
                            </label>
                        </div>

                        {/* Sections of the teacher space */}
                        <div className="mt-5">
                            <div className="flex items-center justify-between mb-2">
                                <p className="text-sm font-bold text-gray-800">Permissions</p>
                                <div className="flex gap-3 text-xs">
                                    <button type="button" onClick={() => setPermissions(TEACHER_SECTIONS.map(s => s.key))} className="text-amber-700 hover:underline">Tout cocher</button>
                                    <button type="button" onClick={() => setPermissions([])} className="text-gray-500 hover:underline">Tout décocher</button>
                                </div>
                            </div>
                            <p className="text-xs text-gray-500 mb-2">Accueil, emploi du temps et notifications sont toujours visibles.</p>
                            <div className="space-y-1.5">
                                {TEACHER_SECTIONS.map(sec => {
                                    const checked = permissions.includes(sec.key);
                                    return (
                                        <label key={sec.key} className={`flex items-start gap-3 rounded-xl border p-2.5 cursor-pointer ${checked ? 'border-amber-300 bg-amber-50/60' : 'border-gray-200'}`}>
                                            <input type="checkbox" className="mt-1 accent-amber-500" checked={checked}
                                                onChange={() => setPermissions(p => checked ? p.filter(k => k !== sec.key) : [...p, sec.key])} />
                                            <span>
                                                <span className="text-sm font-semibold text-gray-800 flex items-center gap-1.5">{sec.label}{sec.sensitive && <ShieldAlert size={14} className="text-red-500" />}</span>
                                                <span className="block text-xs text-gray-500">{sec.description}</span>
                                            </span>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>
                        {msg && <p className={`mt-3 text-sm ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.text}</p>}
                        <div className="mt-5 flex items-center justify-between gap-2">
                            {account ? <button onClick={remove} disabled={busy} className="text-sm text-red-600 hover:underline">Supprimer l&apos;accès</button> : <span />}
                            <button onClick={save} disabled={busy} className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold flex items-center gap-2 disabled:opacity-60">
                                {busy && <Loader2 size={16} className="animate-spin" />} {account ? 'Mettre à jour' : "Créer l'accès"}
                            </button>
                        </div>
                    </div>
                </div>
            , document.body)}
        </>
    );
}
