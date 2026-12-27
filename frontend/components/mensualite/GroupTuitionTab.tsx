'use client';

import { useEffect, useState } from 'react';
import { groupsService } from '@/lib/services/groups';
import { tuitionsService, TuitionRow } from '@/lib/services/tuitions';
import { getAcademicMonths, formatMonth, getCurrentAcademicMonth } from '@/lib/academicMonths';
import Button from '@/components/Button';

interface Group {
    id: string;
    name: string;
    subject?: string;
    type?: string;
    level?: string;
}

const STATUS_STYLES: Record<TuitionRow['status'], { label: string; className: string }> = {
    PAID: { label: 'Payé', className: 'bg-green-100 text-green-700' },
    PARTIAL: { label: 'Partiel', className: 'bg-orange-100 text-orange-700' },
    PENDING: { label: 'Impayé', className: 'bg-red-100 text-red-700' },
};

export default function GroupTuitionTab() {
    const [groups, setGroups] = useState<Group[]>([]);
    const [groupId, setGroupId] = useState('');
    const [month, setMonth] = useState(getCurrentAcademicMonth());
    const [rows, setRows] = useState<TuitionRow[]>([]);
    const [drafts, setDrafts] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        // Soutien + Communication (languages) groups: both are paid by the month
        Promise.all([groupsService.getAll('SOUTIEN'), groupsService.getAll('COMMUNICATION')])
            .then(([a, b]) => setGroups([...(a || []), ...(b || [])])).catch(() => setError('Impossible de charger les groupes'));
    }, []);

    useEffect(() => {
        if (!groupId) {
            setRows([]);
            return;
        }
        let cancelled = false;
        setLoading(true);
        setError('');
        setRows([]);
        setDrafts({});
        tuitionsService
            .getByGroup(groupId, month)
            .then((data) => {
                if (cancelled) return;
                setRows(data);
                setDrafts(Object.fromEntries(data.map((r) => [r.studentId, String(r.amountPaid)])));
            })
            .catch((err) => {
                if (cancelled) return;
                setError(err.response?.data?.message || 'Impossible de charger les paiements');
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [groupId, month]);

    const handleSave = async (row: TuitionRow) => {
        const value = Number(drafts[row.studentId]);
        if (isNaN(value) || value <= row.amountPaid) {
            setError('Le montant doit être supérieur au montant déjà payé');
            return;
        }
        setError('');
        try {
            const updated = await tuitionsService.mark({
                studentId: row.studentId,
                subjectKey: row.subjectKey,
                subjectLabel: row.subjectLabel,
                groupId,
                month,
                amountPaid: value,
                method: 'Cash',
            });
            setRows((prev) => prev.map((r) => (r.studentId === row.studentId ? { ...r, ...updated } : r)));
        } catch (err: any) {
            setError(err.response?.data?.message || "Échec de l'enregistrement");
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap gap-4">
                <select
                    value={groupId}
                    onChange={(e) => setGroupId(e.target.value)}
                    className="px-4 py-2 border-2 border-gray-200 rounded-lg"
                >
                    <option value="">Sélectionner un groupe</option>
                    {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                            {g.type === 'COMMUNICATION' ? 'Communication · ' : ''}{g.name} {g.subject ? `(${g.subject})` : ''}
                        </option>
                    ))}
                </select>
                <select
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                    className="px-4 py-2 border-2 border-gray-200 rounded-lg"
                >
                    {getAcademicMonths().map((m) => (
                        <option key={m} value={m}>
                            {formatMonth(m)}
                        </option>
                    ))}
                </select>
            </div>

            {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg">{error}</div>}
            {loading && <p className="text-gray-500">Chargement...</p>}

            {!loading && groupId && rows.length === 0 && (
                <p className="text-gray-500 text-center py-8">Aucun élève dans ce groupe</p>
            )}

            {rows.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-gray-200">
                    <table className="table-cards w-full border-collapse">
                        <thead>
                            <tr className="bg-gray-100">
                                <th className="border border-gray-200 p-3 text-left">Élève</th>
                                <th className="border border-gray-200 p-3 text-left">Matière</th>
                                <th className="border border-gray-200 p-3 text-right">Montant dû</th>
                                <th className="border border-gray-200 p-3 text-right">Montant payé</th>
                                <th className="border border-gray-200 p-3 text-center">Statut</th>
                                <th className="border border-gray-200 p-3 text-center">Action</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white">
                            {rows.map((row) => (
                                <tr key={row.studentId}>
                                    <td data-title className="border border-gray-200 p-3">
                                        {row.student.name} {row.student.surname}
                                    </td>
                                    <td data-label="Matière" className="border border-gray-200 p-3">
                                        {row.subjectLabel}
                                        {row.subjectMismatch && (
                                            <span
                                                className="ml-2 inline-block px-1.5 py-0.5 rounded text-xs font-medium bg-yellow-100 text-yellow-800 cursor-help"
                                                title={`La matière du groupe ne correspond à aucune matière enregistrée pour cet élève. Le prix affiché a été deviné à partir de son unique matière configurée (clé: ${row.subjectKey}) — vérifiez avant d'enregistrer un paiement.`}
                                            >
                                                ⚠ à vérifier
                                            </span>
                                        )}
                                    </td>
                                    <td data-label="Montant dû" className="border border-gray-200 p-3 text-right">
                                        {row.amountDue > 0 ? (
                                            `${row.amountDue} DH`
                                        ) : (
                                            <span className="text-red-600 text-xs font-medium" title="Aucun tarif trouvé pour cette matière/niveau — vérifiez les matières de l'élève ou les tarifs (Finance &gt; Prix)">
                                                Prix non configuré
                                            </span>
                                        )}
                                    </td>
                                    <td data-label="Montant payé" className="border border-gray-200 p-3 text-right">
                                        <input
                                            type="number"
                                            value={drafts[row.studentId] ?? ''}
                                            onChange={(e) =>
                                                setDrafts((prev) => ({ ...prev, [row.studentId]: e.target.value }))
                                            }
                                            className="w-24 px-2 py-1 border border-gray-300 rounded text-right"
                                        />
                                    </td>
                                    <td data-label="Statut" className="border border-gray-200 p-3 text-center">
                                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${STATUS_STYLES[row.status].className}`}>
                                            {STATUS_STYLES[row.status].label}
                                        </span>
                                    </td>
                                    <td data-label="Action" className="border border-gray-200 p-3 text-center">
                                        <Button size="sm" onClick={() => handleSave(row)}>
                                            Enregistrer
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
