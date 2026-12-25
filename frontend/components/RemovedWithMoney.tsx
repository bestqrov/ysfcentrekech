'use client';

import { useCallback, useEffect, useState } from 'react';
import { deleteStudent, getRemovedStudents, RemovedStudent } from '@/lib/services/students';
import { dh } from '@/lib/installments';
import DeleteWithMoneyDialog from './DeleteWithMoneyDialog';

// People already deleted whose payments are still counted, so the admin can take the
// money out afterwards. Nothing is shown when there are none.
export default function RemovedWithMoney({ kind, refresh, onChanged }: { kind: 'FORMATION' | 'SOUTIEN'; refresh?: unknown; onChanged?: () => void }) {
    const [list, setList] = useState<RemovedStudent[]>([]);
    const [target, setTarget] = useState<RemovedStudent | null>(null);
    const load = useCallback(() => getRemovedStudents().then(l => setList(l.filter(s => s.kind === kind))).catch(() => setList([])), [kind]);
    useEffect(() => { load(); }, [load, refresh]);

    if (!list.length) return null;
    return (
        <details className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm">
            <summary className="cursor-pointer font-semibold text-amber-900">
                Supprimés, argent encore compté : {list.length} ({dh(list.reduce((t, s) => t + s.amount, 0))})
            </summary>
            <ul className="mt-3 divide-y divide-amber-200">
                {list.map(s => (
                    <li key={s.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-gray-800">{s.name} · supprimé le {new Date(s.archivedAt).toLocaleDateString('fr-FR')}</span>
                        <button onClick={() => setTarget(s)} className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-red-700 font-semibold hover:bg-red-50">Retirer {dh(s.amount)}</button>
                    </li>
                ))}
            </ul>
            {target && <DeleteWithMoneyDialog title="Retirer l'argent des comptes ?" name={target.name}
                getMoney={async () => target.amount}
                onConfirm={async remove => { if (remove) { await deleteStudent(target.id, true); await load(); onChanged?.(); } }}
                onClose={() => setTarget(null)} />}
        </details>
    );
}
