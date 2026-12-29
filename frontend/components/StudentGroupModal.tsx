'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { groupsService } from '@/lib/services/groups';

interface StudentGroupModalProps {
    isOpen: boolean;
    onClose: () => void;
    student: any;
    // Trainee of a Formation Pro: only formation groups are offered, those of this
    // formation first
    formation?: string | null;
    onAssigned?: () => void;
}

const norm = (s: unknown) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
const labelOf = (g: any) => `${g.name}${g.type === 'FORMATION' ? (g.formation?.name ? ` — ${g.formation.name}` : '') : (g.subject ? ` — ${g.subject}` : '')}`;

// "Assigner au groupe": adds the student / trainee to a group (soutien or formation)
export default function StudentGroupModal({ isOpen, onClose, student, formation, onAssigned }: StudentGroupModalProps) {
    const [groups, setGroups] = useState<any[]>([]);
    const [selectedGroupId, setSelectedGroupId] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!isOpen) return;
        setSelectedGroupId(''); setError('');
        groupsService.getAll().then(setGroups).catch(() => setError('Impossible de charger les groupes'));
    }, [isOpen]);

    const memberOf = (g: any) => (g.studentIds || g.students?.map((s: any) => s.id) || []).includes(student?.id);

    // What to offer: a trainee sees formation groups only (his formation first);
    // otherwise soutien and formation groups are listed separately
    const { soutien, formationGroups, mine } = useMemo(() => {
        const f = norm(formation);
        const formationGroups = groups.filter(g => g.type === 'FORMATION');
        const mine = f ? formationGroups.filter(g => norm(g.formation?.name) === f || norm(g.name).includes(f)) : [];
        return {
            soutien: formation ? [] : groups.filter(g => g.type !== 'FORMATION'),
            formationGroups: formationGroups.filter(g => !mine.includes(g)),
            mine,
        };
    }, [groups, formation]);

    const handleAssign = async () => {
        const group = groups.find(g => g.id === selectedGroupId);
        if (!group || !student) return;
        setLoading(true); setError('');
        try {
            const currentIds = group.studentIds || group.students?.map((s: any) => s.id) || [];
            if (!currentIds.includes(student.id)) {
                await groupsService.update(group.id, { studentIds: [...currentIds, student.id] });
            }
            onAssigned?.();
            onClose();
        } catch {
            setError("Erreur lors de l'ajout au groupe");
        } finally {
            setLoading(false);
        }
    };

    const option = (g: any) => (
        <option key={g.id} value={g.id} disabled={memberOf(g)}>
            {labelOf(g)}{memberOf(g) ? ' (déjà dans ce groupe)' : ''}
        </option>
    );
    const nothing = !mine.length && !formationGroups.length && !soutien.length;

    if (typeof document === 'undefined') return null;
    // Portal: the window may be opened from inside another window (admin trainees list)
    return createPortal(
        <div className={`sheet fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm transition-opacity ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={e => { e.stopPropagation(); onClose(); }}>
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden phone:max-h-[90vh] phone:overflow-y-auto" onClick={e => e.stopPropagation()}>
                <div className="p-6 phone:p-4">
                    <h3 className="text-xl font-bold text-gray-900 mb-1">Assigner au groupe</h3>
                    <p className="text-gray-500 text-sm mb-5">
                        {formation ? 'Stagiaire' : 'Élève'} : <span className="font-semibold text-gray-800">{[student?.name, student?.surname !== '.' ? student?.surname : ''].filter(Boolean).join(' ')}</span>
                        {formation && <> · Formation : <span className="font-semibold text-gray-800">{formation}</span></>}
                    </p>

                    {nothing ? (
                        <p className="rounded-xl bg-amber-50 text-amber-800 text-sm p-3">
                            {formation ? 'Aucun groupe de formation pour le moment. Créez-le dans Formation Pro › Groupes de formation.' : 'Aucun groupe pour le moment. Créez-en un dans Organisation › Groupes.'}
                        </p>
                    ) : (
                        <select value={selectedGroupId} onChange={e => setSelectedGroupId(e.target.value)}
                            className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none">
                            <option value="">-- Sélectionner un groupe --</option>
                            {mine.length > 0 && <optgroup label={`Groupes de « ${formation} »`}>{mine.map(option)}</optgroup>}
                            {formationGroups.length > 0 && <optgroup label={formation ? 'Autres groupes de formation' : 'Formation Pro'}>{formationGroups.map(option)}</optgroup>}
                            {soutien.length > 0 && <optgroup label="Soutien scolaire">{soutien.map(option)}</optgroup>}
                        </select>
                    )}
                    {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

                    <div className="mt-7 flex justify-end gap-3">
                        <button onClick={onClose} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg font-medium">Annuler</button>
                        <button onClick={handleAssign} disabled={!selectedGroupId || loading}
                            className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg font-semibold">
                            {loading ? 'Ajout…' : 'Ajouter au groupe'}
                        </button>
                    </div>
                </div>
            </div>
        </div>,
        document.body,
    );
}
