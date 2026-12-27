'use client';

import { useEffect, useState } from 'react';
import { groupsService } from '@/lib/services/groups';
import { tuitionsService, TuitionHistoryEntry } from '@/lib/services/tuitions';
import { getAcademicMonths, formatMonth } from '@/lib/academicMonths';

interface Group {
    id: string;
    name: string;
    subject?: string;
}

export default function PaymentHistoryTab() {
    const [groups, setGroups] = useState<Group[]>([]);
    const [month, setMonth] = useState('');
    const [groupId, setGroupId] = useState('');
    const [entries, setEntries] = useState<TuitionHistoryEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        Promise.all([groupsService.getAll('SOUTIEN'), groupsService.getAll('COMMUNICATION')])
            .then(([a, b]) => setGroups([...(a || []), ...(b || [])])).catch(() => setError('Impossible de charger les groupes'));
    }, []);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError('');
        tuitionsService
            .getHistory({ month: month || undefined, groupId: groupId || undefined })
            .then((data) => {
                if (cancelled) return;
                setEntries(data);
            })
            .catch((err) => {
                if (cancelled) return;
                setError(err.response?.data?.message || "Impossible de charger l'historique");
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [month, groupId]);

    const total = entries.reduce((sum, e) => sum + e.amountPaid, 0);

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap gap-4">
                <select
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                    className="px-4 py-2 border-2 border-gray-200 rounded-lg"
                >
                    <option value="">Tous les mois</option>
                    {getAcademicMonths().map((m) => (
                        <option key={m} value={m}>
                            {formatMonth(m)}
                        </option>
                    ))}
                </select>
                <select
                    value={groupId}
                    onChange={(e) => setGroupId(e.target.value)}
                    className="px-4 py-2 border-2 border-gray-200 rounded-lg"
                >
                    <option value="">Tous les groupes/classes</option>
                    {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                            {g.name} {g.subject ? `(${g.subject})` : ''}
                        </option>
                    ))}
                </select>
            </div>

            {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg">{error}</div>}
            {loading && <p className="text-gray-500">Chargement...</p>}

            {!loading && entries.length === 0 && (
                <p className="text-gray-500 text-center py-8">Aucun paiement trouvé pour ces filtres</p>
            )}

            {!loading && entries.length > 0 && (
                <>
                    <div className="overflow-x-auto rounded-lg border border-gray-200">
                        <table className="table-cards w-full border-collapse">
                            <thead>
                                <tr className="bg-gray-100">
                                    <th className="border border-gray-200 p-3 text-left">Date</th>
                                    <th className="border border-gray-200 p-3 text-left">Élève</th>
                                    <th className="border border-gray-200 p-3 text-left">Groupe/Classe</th>
                                    <th className="border border-gray-200 p-3 text-left">Matière</th>
                                    <th className="border border-gray-200 p-3 text-left">Mois</th>
                                    <th className="border border-gray-200 p-3 text-right">Montant</th>
                                    <th className="border border-gray-200 p-3 text-left">Méthode</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white">
                                {entries.map((entry) => (
                                    <tr key={entry.id}>
                                        <td data-label="Date" className="border border-gray-200 p-3 text-sm text-gray-600">
                                            {entry.paymentDate ? new Date(entry.paymentDate).toLocaleDateString('fr-FR') : '—'}
                                        </td>
                                        <td data-title className="border border-gray-200 p-3">{entry.studentName}</td>
                                        <td data-label="Groupe/Classe" className="border border-gray-200 p-3 text-sm text-gray-600">
                                            {entry.groups.map((g) => g.name).join(', ') || '—'}
                                        </td>
                                        <td data-label="Matière" className="border border-gray-200 p-3">{entry.subjectLabel}</td>
                                        <td data-label="Mois" className="border border-gray-200 p-3">{formatMonth(entry.month)}</td>
                                        <td data-label="Montant" className="border border-gray-200 p-3 text-right font-medium">{entry.amountPaid} DH</td>
                                        <td data-label="Méthode" className="border border-gray-200 p-3 text-sm text-gray-600">{entry.method || '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="text-right text-sm font-semibold text-gray-700">
                        Total: {total} DH ({entries.length} paiement{entries.length > 1 ? 's' : ''})
                    </div>
                </>
            )}
        </div>
    );
}
