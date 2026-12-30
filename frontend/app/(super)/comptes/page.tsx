'use client';

import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, KeyRound, Pencil, Search } from 'lucide-react';
import LinkResult, { SECONDARY } from '@/components/auth/LinkResult';
import { Account, accountsService, errorText, SentLink } from '@/lib/services/accounts';

const ROLES = { ADMIN: 'Administrateur', SECRETARY: 'Secrétaire', TEACHER: 'Professeur' };
const FIELD = 'w-full h-12 px-4 rounded-xl border border-gray-300 bg-white text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20';
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Super admin: give back access to someone who lost their e-mail or password
export default function AccountsPage() {
    const [data, setData] = useState<{ accounts: Account[]; mailReady: boolean } | null>(null);
    const [error, setError] = useState<{ id: string; text: string } | null>(null);
    const [query, setQuery] = useState('');
    const [busy, setBusy] = useState(false);
    const [link, setLink] = useState<{ id: string; result: SentLink } | null>(null);
    const [emailOf, setEmailOf] = useState<{ id: string; value: string } | null>(null);

    const load = useCallback(() => accountsService.list().then(d => { setData(d); setError(null); }).catch(e => setError({ id: '', text: errorText(e) })), []);
    useEffect(() => { load(); }, [load]);

    const run = async (id: string, action: () => Promise<void>) => {
        setBusy(true); setError(null);
        try { await action(); } catch (e) { setError({ id, text: errorText(e) }); }
        setBusy(false);
    };
    const errorLine = (id: string) => error?.id === id && <p role="alert" className="mt-2 rounded-xl bg-red-50 text-red-700 text-sm font-medium px-4 py-3">{error.text}</p>;

    if (!data) return error
        ? <div className="space-y-3">{errorLine('')}<button type="button" onClick={load} className={SECONDARY}>Réessayer</button></div>
        : <p className="py-20 text-center text-gray-500">Chargement…</p>;

    const accounts = data.accounts.filter(a => plain(`${a.name} ${a.email}`).includes(plain(query.trim())));
    return (
        <div className="space-y-5">
            <h1 className="text-xl font-bold">Comptes</h1>
            {!data.mailReady && <p className="rounded-xl bg-amber-50 text-amber-900 text-sm px-4 py-3">L&apos;envoi d&apos;e-mails n&apos;est pas configuré : envoyez les liens par WhatsApp ou copiez-les.</p>}
            <div className="relative">
                <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" />
                <input aria-label="Chercher un compte" placeholder="Nom ou e-mail" className={`${FIELD} !pl-11`} value={query} onChange={e => setQuery(e.target.value)} />
            </div>
            <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100 px-4">
                {accounts.map(a => (
                    <div key={a.id} className="py-4">
                        <p className="font-semibold">{a.name} <span className="font-normal text-sm text-gray-500">· {ROLES[a.role]}</span></p>
                        <p className="text-sm text-gray-600 break-all flex items-center gap-1">{a.email} {a.emailVerifiedAt && <BadgeCheck size={16} className="shrink-0 text-green-600" aria-label="E-mail vérifié" />}</p>
                        {emailOf?.id === a.id ? (
                            <form className="flex flex-wrap gap-2 mt-2" onSubmit={e => { e.preventDefault(); run(a.id, async () => { await accountsService.email(a.id, emailOf.value); setEmailOf(null); setLink(null); await load(); }); }}>
                                <input type="email" required autoFocus autoCapitalize="none" aria-label="Nouvel e-mail" className={`${FIELD} !w-auto flex-1 min-w-[200px]`} value={emailOf.value} onChange={e => setEmailOf({ id: a.id, value: e.target.value })} />
                                <button disabled={busy} className="h-12 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50">Enregistrer</button>
                                <button type="button" onClick={() => setEmailOf(null)} className={`${SECONDARY} !h-12`}>Annuler</button>
                            </form>
                        ) : (
                            <div className="flex flex-wrap gap-2 mt-2">
                                <button type="button" disabled={busy} className={SECONDARY} onClick={() => run(a.id, async () => setLink({ id: a.id, result: await accountsService.link(a.id) }))}><KeyRound size={16} /> Nouveau mot de passe</button>
                                <button type="button" disabled={busy} className={SECONDARY} onClick={() => setEmailOf({ id: a.id, value: a.email })}><Pencil size={15} /> E-mail</button>
                            </div>
                        )}
                        {errorLine(a.id)}
                        {link?.id === a.id && <div className="mt-3"><LinkResult result={link.result} /></div>}
                    </div>
                ))}
                {!accounts.length && <p className="p-8 text-center text-gray-500">Aucun compte trouvé</p>}
            </div>
        </div>
    );
}
