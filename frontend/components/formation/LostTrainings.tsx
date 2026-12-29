'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import api from '@/lib/api';
import { dh } from '@/lib/installments';

// Money received for a training whose registration was deleted: counted on the dashboard
// but in no list. One click puts the registration back, without a new payment.
export default function LostTrainings({ refresh, onRestored }: { refresh?: unknown; onRestored: () => void }) {
    const [list, setList] = useState<any[]>([]);
    const [busy, setBusy] = useState('');
    const [error, setError] = useState('');
    const load = useCallback(() => api.get('/payments/receipts')
        .then(r => setList((r.data?.data || []).filter((p: any) => p.orphan && p.type === 'FORMATION' && p.total > 0)))
        .catch(() => setList([])), []);
    useEffect(() => { load(); }, [load, refresh]);

    const restore = async (id: string) => {
        setBusy(id);
        setError('');
        try {
            await api.post(`/payments/${id}/restore`);
            await load();
            onRestored();
        } catch (e: any) {
            setError(e?.response?.data?.message || 'Impossible de rétablir cette inscription, réessayez.');
        } finally {
            setBusy('');
        }
    };

    if (!list.length) return null;
    return (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 text-sm">
            <p className="font-semibold text-amber-900">Argent reçu sans inscription : {dh(list.reduce((t, p) => t + p.total, 0))}</p>
            <p className="text-amber-800">L&apos;inscription a été supprimée, mais son argent est toujours compté dans le tableau de bord.</p>
            {error && <p className="mt-2 text-red-700">{error}</p>}
            <ul className="mt-2 divide-y divide-amber-200">
                {list.map(p => (
                    <li key={p.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-gray-800"><b>{p.name}</b> · {p.items[0]?.description} · {dh(p.total)} · {new Date(p.date).toLocaleDateString('fr-FR')}</span>
                        <button type="button" disabled={!!busy} onClick={() => restore(p.id)}
                            className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700 disabled:opacity-60 inline-flex items-center gap-2">
                            {busy === p.id && <Loader2 size={14} className="animate-spin" />} Rétablir l&apos;inscription
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}
