'use client';

import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { getStudents } from '@/lib/services/students';
import { groupsService } from '@/lib/services/groups';
import PaymentChecklist from './PaymentChecklist';

interface StudentOption {
    id: string;
    name: string;
    surname: string;
}

interface Group {
    id: string;
    name: string;
    subject?: string;
    type?: string;
    students?: StudentOption[];
}

interface Props {
    open: boolean;
    onClose: () => void;
}

export default function NewPaymentModal({ open, onClose }: Props) {
    const [mode, setMode] = useState<'search' | 'group'>('search');
    const [allStudents, setAllStudents] = useState<StudentOption[]>([]);
    const [query, setQuery] = useState('');
    const [groups, setGroups] = useState<Group[]>([]);
    const [groupId, setGroupId] = useState('');
    const [selected, setSelected] = useState<StudentOption | null>(null);
    const [loadError, setLoadError] = useState('');

    useEffect(() => {
        if (!open) return;
        setMode('search');
        setQuery('');
        setGroupId('');
        setSelected(null);
        setLoadError('');
        getStudents().then(setAllStudents).catch(() => setLoadError('Impossible de charger les élèves'));
        // Soutien + Communication (languages) groups: both are paid by the month
        Promise.all([groupsService.getAll('SOUTIEN'), groupsService.getAll('COMMUNICATION')])
            .then(([a, b]) => setGroups([...(a || []), ...(b || [])])).catch(() => setLoadError('Impossible de charger les groupes'));
    }, [open]);

    const matches = useMemo(() => {
        if (!query.trim()) return [];
        const q = query.toLowerCase();
        return allStudents
            .filter((s) => s.name.toLowerCase().startsWith(q) || s.surname.toLowerCase().startsWith(q))
            .slice(0, 8);
    }, [query, allStudents]);

    const selectedGroup = groups.find((g) => g.id === groupId) || null;

    const pickStudent = (student: StudentOption) => {
        setSelected(student);
        setQuery(`${student.name} ${student.surname}`);
    };

    if (!open) return null;

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                <div className="flex justify-between items-center px-6 phone:px-4 py-4 border-b border-gray-200 sticky top-0 bg-white">
                    <h2 className="text-lg font-bold text-gray-900">Nouveau Paiement</h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-6 phone:p-4 space-y-4">
                    {loadError && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm">{loadError}</div>}

                    <div className="flex gap-2 border-b border-gray-200">
                        <button
                            onClick={() => {
                                setMode('search');
                                setSelected(null);
                                setGroupId('');
                            }}
                            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${
                                mode === 'search' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500'
                            }`}
                        >
                            Rechercher élève
                        </button>
                        <button
                            onClick={() => {
                                setMode('group');
                                setSelected(null);
                                setQuery('');
                            }}
                            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${
                                mode === 'group' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500'
                            }`}
                        >
                            Par Groupe / Classe
                        </button>
                    </div>

                    {mode === 'search' && (
                        <div className="relative max-w-md">
                            <input
                                type="text"
                                value={query}
                                onChange={(e) => {
                                    setQuery(e.target.value);
                                    setSelected(null);
                                }}
                                placeholder="Tapez la 1ère lettre du nom ou prénom..."
                                className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg"
                            />
                            {!selected && matches.length > 0 && (
                                <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-64 overflow-y-auto">
                                    {matches.map((s) => (
                                        <button
                                            key={s.id}
                                            onClick={() => pickStudent(s)}
                                            className="w-full text-left px-4 py-2 hover:bg-gray-50"
                                        >
                                            {s.name} {s.surname}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {mode === 'group' && (
                        <div className="space-y-3">
                            <select
                                value={groupId}
                                onChange={(e) => {
                                    setGroupId(e.target.value);
                                    setSelected(null);
                                }}
                                className="w-full max-w-md px-4 py-2 border-2 border-gray-200 rounded-lg"
                            >
                                <option value="">Sélectionner un groupe/classe...</option>
                                {groups.map((g) => (
                                    <option key={g.id} value={g.id}>
                                        {g.type === 'COMMUNICATION' ? 'Communication · ' : ''}{g.name} {g.subject ? `(${g.subject})` : ''}
                                    </option>
                                ))}
                            </select>

                            {selectedGroup && (
                                <div className="rounded-lg border border-gray-200 divide-y divide-gray-100">
                                    {(selectedGroup.students || []).length === 0 ? (
                                        <p className="text-gray-500 text-center py-4 text-sm">Aucun élève dans ce groupe</p>
                                    ) : (
                                        selectedGroup.students!.map((s) => (
                                            <button
                                                key={s.id}
                                                onClick={() => pickStudent(s)}
                                                className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 ${
                                                    selected?.id === s.id ? 'bg-blue-50 font-medium' : ''
                                                }`}
                                            >
                                                {s.name} {s.surname}
                                            </button>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {selected && (
                        <div className="pt-2 border-t border-gray-200">
                            <PaymentChecklist studentId={selected.id} studentName={`${selected.name} ${selected.surname}`} />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
