'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Loader2, Plus, RotateCcw, Upload } from 'lucide-react';
import { SECONDARY } from '@/components/auth/LinkResult';
import { Modal } from '@/components/ui/Modal';
import { errorText } from '@/lib/services/accounts';
import { Backup, backupsService, Overview } from '@/lib/services/backups';

const KINDS = { auto: 'Automatique', manual: 'Manuelle', 'before-restore': 'Avant restauration', import: 'Fichier importé' };
const when = (d: string) => new Date(d).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const size = (n: number) => n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} Ko` : `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`;
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

const Warning = ({ children }: { children: React.ReactNode }) => (
    <p className="flex gap-2 rounded-xl bg-red-50 text-red-800 text-sm font-medium px-4 py-3"><AlertTriangle size={18} className="shrink-0 mt-0.5" /><span>{children}</span></p>
);

export default function BackupsPage() {
    const [data, setData] = useState<Overview | null>(null);
    const [error, setError] = useState('');
    const [done, setDone] = useState('');
    const [busy, setBusy] = useState('');
    const [chosen, setChosen] = useState<Backup | null>(null);
    const [word, setWord] = useState('');
    const input = useRef<HTMLInputElement>(null);

    const load = useCallback(() => backupsService.overview().then(setData).catch(e => setError(errorText(e))), []);

    // Follows a restore until it ends (also when the page is opened in the middle of one)
    const follow = useCallback(async () => {
        for (let missed = 0; missed < 20; await wait(1500)) {
            try {
                const { job, last } = await backupsService.status();
                missed = 0;
                if (job) { setBusy(job.step); continue; }
                if (last?.ok) setDone(last.type === 'restore' ? 'Données restaurées.' : 'Terminé.'); else setError(last?.error || 'Opération interrompue : vérifiez les données.');
                break;
            } catch { missed++; }
        }
        setBusy('');
        await load();
    }, [load]);
    useEffect(() => { backupsService.overview().then(d => { setData(d); if (d.job) { setBusy(d.job.step); follow(); } }).catch(e => setError(errorText(e))); }, [follow]);

    const run = async (label: string, action: () => Promise<any>, message: string) => {
        setBusy(label); setError(''); setDone('');
        try { await action(); setDone(message); } catch (e) { setError(errorText(e)); }
        setBusy('');
        await load();
    };
    const restore = async (b: Backup) => {
        setChosen(null); setBusy('Vérification de la sauvegarde'); setError(''); setDone('');
        try { await backupsService.restore(b.id); } catch (e) { setError(errorText(e)); setBusy(''); return; }
        await follow();
    };

    if (!data) return error
        ? <div className="space-y-3"><Warning>{error}</Warning><button type="button" onClick={() => { setError(''); load(); }} className={SECONDARY}>Réessayer</button></div>
        : <p className="py-20 text-center text-gray-500">Chargement…</p>;

    return (
        <div className="space-y-5">
            <div>
                <h1 className="text-xl font-bold">Sauvegardes</h1>
                <p className="text-sm text-gray-600 mt-1">Automatique chaque nuit à 3 h. Gardées 30 jours, puis une par mois pendant un an.</p>
            </div>
            {!data.permanent && <Warning>Stockage non permanent : les sauvegardes seront effacées au prochain déploiement. Ajoutez un « Persistent Storage » dans Coolify.</Warning>}
            {!data.hasKey && <Warning>BACKUP_KEY n&apos;est pas défini dans Coolify : si JWT_SECRET change, ces sauvegardes ne pourront plus être ouvertes.</Warning>}
            {data.late && !busy && <Warning>Aucune sauvegarde depuis plus de 24 heures.{data.last && !data.last.ok ? ` ${data.last.error}` : ''}</Warning>}
            {error && <div role="alert"><Warning>{error}</Warning></div>}
            {done && <p role="status" className="flex gap-2 rounded-xl bg-green-50 text-green-800 text-sm font-medium px-4 py-3"><CheckCircle2 size={18} className="shrink-0" /> {done}</p>}
            {busy && <p role="status" className="flex gap-2 rounded-xl bg-blue-50 text-blue-800 text-sm font-medium px-4 py-3"><Loader2 size={18} className="shrink-0 animate-spin" /> {busy}…</p>}

            <div className="flex phone:flex-col gap-2">
                <button type="button" disabled={!!busy} onClick={() => run('Sauvegarde en cours', backupsService.create, 'Sauvegarde créée et vérifiée.')} className="h-12 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-50"><Plus size={20} /> Sauvegarder maintenant</button>
                <button type="button" disabled={!!busy} onClick={() => input.current?.click()} className={`${SECONDARY} !h-12`}><Upload size={18} /> Importer un fichier</button>
                <input ref={input} type="file" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) run('Envoi et vérification du fichier', () => backupsService.import(f), 'Fichier ajouté à la liste.'); }} />
            </div>

            <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100 px-4">
                {data.backups.map(b => (
                    <div key={b.id} className="py-4 flex phone:flex-col gap-3 md:items-center">
                        <div className="flex-1 min-w-0">
                            <p className="font-semibold first-letter:uppercase">{when(b.at)}</p>
                            <p className="text-sm text-gray-600">{KINDS[b.kind]} · {size(b.size)} · {b.counts.students} élèves · {b.counts.payments} paiements</p>
                            {!b.usable && <p className="text-sm font-medium text-red-700">Illisible : chiffrée avec une autre clé</p>}
                        </div>
                        <div className="flex gap-2">
                            <button type="button" onClick={() => backupsService.download(b.id).catch(e => setError(errorText(e)))} className={SECONDARY}><Download size={16} /> Télécharger</button>
                            <button type="button" disabled={!!busy || !b.usable} onClick={() => { setWord(''); setChosen(b); }} className={SECONDARY}><RotateCcw size={16} /> Restaurer</button>
                        </div>
                    </div>
                ))}
                {!data.backups.length && <p className="p-8 text-center text-gray-500">Aucune sauvegarde pour le moment</p>}
            </div>

            {chosen && (
                <Modal isOpen onClose={() => setChosen(null)} title="Restaurer cette sauvegarde ?">
                    <form className="space-y-4" onSubmit={e => { e.preventDefault(); restore(chosen); }}>
                        <p className="font-semibold text-gray-900 first-letter:uppercase">{when(chosen.at)}</p>
                        <table className="w-full text-sm text-gray-800">
                            <thead><tr className="text-gray-500"><th /><th className="py-1 text-right font-medium">Maintenant</th><th className="py-1 text-right font-medium">Après</th></tr></thead>
                            <tbody>
                                <tr><td className="py-1">Élèves</td><td className="text-right">{data.now.students}</td><td className="text-right font-bold">{chosen.counts.students}</td></tr>
                                <tr><td className="py-1">Paiements</td><td className="text-right">{data.now.payments}</td><td className="text-right font-bold">{chosen.counts.payments}</td></tr>
                            </tbody>
                        </table>
                        <Warning>Tout ce qui a été ajouté ou modifié après cette date sera retiré, et les mots de passe redeviendront ceux de cette date. L&apos;application sera bloquée quelques instants.</Warning>
                        <p className="text-sm text-gray-600">Les données actuelles sont d&apos;abord sauvegardées : vous pourrez revenir en arrière.</p>
                        <label className="block text-sm font-medium text-gray-700">Écrivez RESTAURER pour confirmer
                            <input value={word} onChange={e => setWord(e.target.value.toUpperCase())} autoComplete="off" autoCapitalize="characters" className="mt-1 w-full h-12 px-4 rounded-xl border border-gray-300 bg-white text-gray-900 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/20" />
                        </label>
                        <button disabled={word.trim() !== 'RESTAURER'} className="w-full h-12 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold disabled:opacity-40">Restaurer</button>
                    </form>
                </Modal>
            )}
        </div>
    );
}
