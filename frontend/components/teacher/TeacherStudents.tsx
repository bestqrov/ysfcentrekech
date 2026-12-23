'use client';

import { useEffect, useState } from 'react';
import { Phone, Search } from 'lucide-react';
import api from '@/lib/api';
import { errMsg, waNumber } from './types';

interface Row { id: string; name: string; surname: string; photo?: string | null; active: boolean; present: number; absences: number; average: number | null; graded: number; parentName?: string | null; parentPhone?: string | null }
interface Group { id: string; name: string; subject: string; students: Row[] }

// "Mes élèves": per group, absences (this month + last) and average on 20.
// Parents' phone numbers only when the admin opened "Téléphones des parents".
export default function TeacherStudents() {
    const [groups, setGroups] = useState<Group[] | null>(null);
    const [groupId, setGroupId] = useState('');
    const [q, setQ] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        api.get('/teacher-space/students')
            .then(r => { const g: Group[] = r.data.data || []; setGroups(g); setGroupId(g[0]?.id || ''); })
            .catch(e => setError(errMsg(e, 'Impossible de charger vos élèves')));
    }, []);

    if (error) return <p className="rounded-2xl bg-red-50 text-red-700 p-4 text-sm">{error}</p>;
    if (!groups) return <div className="flex justify-center py-10"><div className="w-8 h-8 border-4 border-sky-200 border-t-sky-600 rounded-full animate-spin" /></div>;
    if (!groups.length) return <p className="text-sm text-gray-500">Aucun groupe ne vous est attribué.</p>;

    const group = groups.find(g => g.id === groupId) || groups[0];
    const rows = group.students
        .filter(s => `${s.name} ${s.surname}`.toLowerCase().includes(q.trim().toLowerCase()))
        .sort((a, b) => b.absences - a.absences || a.name.localeCompare(b.name));
    const avgs = group.students.map(s => s.average).filter((v): v is number => v !== null);
    const classAvg = avgs.length ? (avgs.reduce((a, b) => a + b, 0) / avgs.length).toFixed(2) : '—';
    const watch = group.students.filter(s => s.absences >= 3).length;

    return (
        <div className="space-y-4">
            <div className="flex gap-2 overflow-x-auto pb-1">
                {groups.map(g => (
                    <button key={g.id} onClick={() => setGroupId(g.id)} className={`shrink-0 px-3.5 py-2 rounded-full text-sm font-semibold ${g.id === group.id ? 'bg-sky-600 text-white' : 'bg-white border text-gray-600'}`}>
                        {g.subject} · {g.name}
                    </button>
                ))}
            </div>

            <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl bg-white border p-3"><p className="text-xs text-gray-500 font-semibold">Élèves</p><p className="text-xl font-black">{group.students.length}</p></div>
                <div className="rounded-2xl bg-white border p-3"><p className="text-xs text-gray-500 font-semibold">Moyenne</p><p className="text-xl font-black">{classAvg}</p></div>
                <div className={`rounded-2xl border p-3 ${watch ? 'bg-amber-50 border-amber-200' : 'bg-white'}`}><p className={`text-xs font-semibold ${watch ? 'text-amber-700' : 'text-gray-500'}`}>≥ 3 absences</p><p className={`text-xl font-black ${watch ? 'text-amber-700' : ''}`}>{watch}</p></div>
            </div>

            <div className="flex items-center gap-2 border rounded-xl px-3 bg-white">
                <Search size={16} className="text-gray-400" />
                <input value={q} onChange={e => setQ(e.target.value)} placeholder="Rechercher un élève" className="flex-1 py-2.5 outline-none text-sm" />
            </div>

            <p className="text-xs text-gray-500">Absences : ce mois et le mois dernier (séances réellement tenues). Moyenne sur 20 de vos contrôles.</p>

            <div className="rounded-3xl bg-white border divide-y">
                {rows.map(s => (
                    <div key={s.id} className="p-3 flex items-center gap-3">
                        {s.photo
                            ? <img src={s.photo} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" />
                            : <div className="w-10 h-10 rounded-full bg-sky-100 text-sky-700 font-bold flex items-center justify-center shrink-0">{s.name.charAt(0)}</div>}
                        <div className="min-w-0 flex-1">
                            <p className="font-semibold text-gray-900 truncate">{s.name} {s.surname}{!s.active && <span className="ml-2 text-[10px] font-bold text-gray-500 bg-gray-100 rounded px-1.5 py-0.5">inactif</span>}</p>
                            <div className="flex flex-wrap gap-1.5 mt-1">
                                <span className={`text-[11px] font-bold rounded-full px-2 py-0.5 ${s.absences >= 3 ? 'bg-red-100 text-red-700' : s.absences > 0 ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-700'}`}>
                                    {s.absences} absence{s.absences > 1 ? 's' : ''}
                                </span>
                                <span className="text-[11px] font-bold rounded-full px-2 py-0.5 bg-gray-100 text-gray-700">
                                    {s.average !== null ? `${s.average}/20 (${s.graded} note${s.graded > 1 ? 's' : ''})` : 'Pas de note'}
                                </span>
                            </div>
                            {s.parentPhone && <p className="text-xs text-gray-500 mt-1 truncate">{s.parentName ? `${s.parentName} · ` : ''}{s.parentPhone}</p>}
                        </div>
                        {s.parentPhone && (
                            <div className="flex gap-1.5 shrink-0">
                                <a href={`tel:${s.parentPhone}`} className="p-2 rounded-xl bg-gray-100 text-gray-700" title="Appeler le parent"><Phone size={16} /></a>
                                <a href={`https://wa.me/${waNumber(s.parentPhone)}`} target="_blank" rel="noopener noreferrer" className="px-2.5 py-2 rounded-xl bg-green-600 text-white text-xs font-bold" title="WhatsApp">WhatsApp</a>
                            </div>
                        )}
                    </div>
                ))}
                {!rows.length && <p className="p-4 text-sm text-gray-500">Aucun élève trouvé.</p>}
            </div>
        </div>
    );
}
