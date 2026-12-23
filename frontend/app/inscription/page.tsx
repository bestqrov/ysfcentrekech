'use client';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, X } from 'lucide-react';
import useAuthStore from '../../store/useAuthStore';
import { copyrightLine } from '@/lib/platform';

// Self sign-up for a new centre: 30-day free trial, the person becomes its admin
const PERKS = [
    'Inscriptions, mensualités et reçus',
    'Cartes QR et pointage à l\'entrée',
    'Espace professeur et pages parents',
    'Emploi du temps avec détection des conflits',
];

export default function SignupPage() {
    const router = useRouter();
    const signup = useAuthStore(s => s.signup);
    const loading = useAuthStore(s => s.loading);
    const [form, setForm] = useState({ centreName: '', name: '', email: '', phone: '', city: '', password: '' });
    const [error, setError] = useState<string | null>(null);
    const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        if (form.password.length < 8) return setError('Mot de passe : 8 caractères minimum');
        const res = await signup({ ...form, email: form.email.trim() });
        if (!res.success) return setError(res.message || 'Inscription impossible');
        router.push('/admin/settings');
    };

    const input = 'w-full px-5 py-3.5 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:bg-white focus:border-indigo-500 outline-none font-semibold';

    return (
        <div className="min-h-screen flex flex-col lg:flex-row bg-white text-slate-900">
            <div className="lg:w-5/12 bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-900 text-white p-10 lg:p-16 flex flex-col justify-center">
                <p className="text-2xl font-black tracking-tight mb-6">Arwa<span className="text-indigo-400">Educ</span></p>
                <h1 className="text-4xl font-black tracking-tight leading-tight">Gérez votre centre <span className="text-indigo-400">en ligne</span></h1>
                <p className="mt-4 text-indigo-100/70 text-lg">30 jours d&apos;essai gratuit, sans carte bancaire.</p>
                <ul className="mt-8 space-y-3">
                    {PERKS.map(p => (
                        <li key={p} className="flex items-center gap-3 text-indigo-50"><CheckCircle2 size={20} className="text-emerald-400 shrink-0" /> {p}</li>
                    ))}
                </ul>
            </div>

            <div className="flex-1 flex items-center justify-center p-8">
                <form onSubmit={submit} className="w-full max-w-md space-y-4">
                    <h2 className="text-3xl font-black tracking-tight">Créer votre <span className="text-indigo-600">centre</span></h2>

                    {error && (
                        <div className="p-3 bg-red-50 text-red-700 text-sm rounded-2xl border-2 border-red-100 flex items-center gap-3 font-bold">
                            <X size={18} /> {error}
                        </div>
                    )}

                    <input className={input} placeholder="Nom du centre *" value={form.centreName} onChange={set('centreName')} required />
                    <input className={input} placeholder="Votre nom complet *" value={form.name} onChange={set('name')} required />
                    <input className={input} type="email" placeholder="Email (identifiant de connexion) *" value={form.email} onChange={set('email')} required autoComplete="email" />
                    <div className="grid grid-cols-2 gap-3">
                        <input className={input} placeholder="Téléphone" value={form.phone} onChange={set('phone')} />
                        <input className={input} placeholder="Ville" value={form.city} onChange={set('city')} />
                    </div>
                    <input className={input} type="password" placeholder="Mot de passe (8 caractères min.) *" value={form.password} onChange={set('password')} required autoComplete="new-password" />

                    <button disabled={loading} className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-2xl font-black text-lg">
                        {loading ? 'Création…' : 'Commencer l\'essai gratuit'}
                    </button>
                    <p className="text-center text-sm text-slate-500">
                        Déjà un compte ? <a href="/login" className="font-bold text-indigo-600 hover:underline">Se connecter</a>
                    </p>
                    <p className="text-center text-[11px] text-slate-400">{copyrightLine()}</p>
                </form>
            </div>
        </div>
    );
}
