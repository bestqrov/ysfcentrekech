'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import api from '@/lib/api';
import { homeFor } from '@/lib/homeFor';
import useAuthStore from '@/store/useAuthStore';
import AuthCard, { AUTH_BUTTON, AUTH_FIELD } from './AuthCard';

const errorOf = (e: any) => e?.response?.data?.error || 'Connexion impossible, réessayez';

// The 24-character code (from the link or typed), then the password.
// Nothing is used up by opening the link: only the button does.
export default function CodePasswordForm({ title, button }: { title: string; button: string }) {
    const router = useRouter();
    const [code, setCode] = useState('');
    const [account, setAccount] = useState<{ name: string; email: string; centre: string } | null>(null);
    const [password, setPassword] = useState('');
    const [visible, setVisible] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const check = useCallback(async (value: string) => {
        setBusy(true); setError('');
        try { setAccount((await api.post('/auth/code/check', { code: value })).data.data); } catch (e) { setError(errorOf(e)); }
        setBusy(false);
    }, []);
    useEffect(() => {
        const fromLink = decodeURIComponent(window.location.hash.slice(1));
        if (!fromLink) return;
        setCode(fromLink);
        window.history.replaceState(null, '', window.location.pathname); // not kept in the history
        check(fromLink);
    }, [check]);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!account) { check(code); return; }
        setBusy(true); setError('');
        try {
            const { email } = (await api.post('/auth/code/use', { code, password })).data.data;
            const res = await useAuthStore.getState().login(email, password);
            router.replace(res.success ? homeFor(useAuthStore.getState().user?.role) : '/login');
        } catch (err) { setError(errorOf(err)); setBusy(false); }
    };

    return (
        <AuthCard title={title}>
            <form onSubmit={submit} className="space-y-4">
                {account ? (
                    <>
                        <div className="text-center text-slate-600"><p className="font-bold text-slate-900">{account.centre}</p><p className="break-all">{account.name} · {account.email}</p></div>
                        <input type="email" name="username" autoComplete="username" value={account.email} readOnly hidden />
                        <div className="relative">
                            <input autoFocus type={visible ? 'text' : 'password'} required minLength={8} autoComplete="new-password" autoCapitalize="none" aria-label="Nouveau mot de passe" placeholder="Nouveau mot de passe" className={`${AUTH_FIELD} !pr-14`} value={password} onChange={e => setPassword(e.target.value)} />
                            <button type="button" onClick={() => setVisible(v => !v)} aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} className="absolute right-1 inset-y-0 w-12 flex items-center justify-center text-slate-500">{visible ? <EyeOff size={20} /> : <Eye size={20} />}</button>
                        </div>
                        <p className="text-sm text-slate-600">8 caractères minimum.</p>
                    </>
                ) : (
                    <input required autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-label="Code de 24 caractères" placeholder="Code de 24 caractères" className={`${AUTH_FIELD} font-mono !text-sm text-center`} value={code} onChange={e => setCode(e.target.value.toUpperCase())} />
                )}
                {error && <p role="alert" className="rounded-xl bg-red-50 text-red-700 text-sm font-medium px-4 py-3">{error}</p>}
                <button disabled={busy} className={AUTH_BUTTON}>{busy ? 'Un instant…' : account ? button : 'Continuer'}</button>
                <Link href="/login" className="block text-center text-sm font-semibold text-indigo-600 py-2">Retour à la connexion</Link>
            </form>
        </AuthCard>
    );
}
