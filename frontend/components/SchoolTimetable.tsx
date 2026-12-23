'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, AlertTriangle, Printer } from 'lucide-react';
import { groupsService } from '@/lib/services/groups';
import { DAYS, ScheduleGroup, Session, sessionsOf, findConflicts, describeConflict } from '@/lib/scheduleConflicts';
import { levelLabel } from '@/lib/levels';

type View = 'all' | 'room' | 'teacher' | 'level';

const COLORS: Record<string, { bg: string; border: string }> = {
    PRIMAIRE: { bg: '#d1fae5', border: '#10b981' },
    COLLEGE: { bg: '#dbeafe', border: '#3b82f6' },
    LYCEE: { bg: '#ede9fe', border: '#8b5cf6' },
    FORMATION: { bg: '#ffedd5', border: '#f97316' },
    OTHER: { bg: '#e0e7ff', border: '#6366f1' },
};
const colorOf = (g: ScheduleGroup) => {
    if (g.type === 'FORMATION') return COLORS.FORMATION;
    const n = String(g.level || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
    if (n.startsWith('PRIMAIRE')) return COLORS.PRIMAIRE;
    if (n.startsWith('COLLEGE')) return COLORS.COLLEGE;
    if (n.startsWith('LYCEE')) return COLORS.LYCEE;
    return COLORS.OTHER;
};
const subjectOf = (g: ScheduleGroup) => (g.type === 'FORMATION' ? g.formation?.name || g.name : g.subject || g.name);
const levelKey = (g: ScheduleGroup) => (g.type === 'FORMATION' ? 'Formation Pro' : levelLabel(g.level) || 'Sans niveau');

// Side-by-side lanes for sessions that overlap in the same day column
const layoutDay = (items: Session[]) => {
    const sorted = [...items].sort((a, b) => a.start - b.start || a.end - b.end);
    const laneEnds: number[] = [];
    const placed = sorted.map(s => {
        let lane = laneEnds.findIndex(end => end <= s.start);
        if (lane === -1) { lane = laneEnds.length; laneEnds.push(s.end); } else laneEnds[lane] = s.end;
        return { s, lane };
    });
    return { placed, lanes: Math.max(1, laneEnds.length) };
};

export default function SchoolTimetable() {
    const [groups, setGroups] = useState<ScheduleGroup[]>([]);
    const [loading, setLoading] = useState(true);
    const [view, setView] = useState<View>('all');
    const [filter, setFilter] = useState('');

    useEffect(() => {
        groupsService.getAll().then(g => setGroups(g || [])).catch(() => setGroups([])).finally(() => setLoading(false));
    }, []);

    const allSessions = useMemo(() => sessionsOf(groups), [groups]);
    const conflicts = useMemo(() => findConflicts(allSessions), [allSessions]);
    const conflictKeys = useMemo(() => new Set(conflicts.flatMap(c => [c.a.key, c.b.key])), [conflicts]);

    // Options of the current filter
    const options = useMemo(() => {
        const set = new Set<string>();
        for (const g of groups) {
            if (view === 'room' && g.room) set.add(g.room);
            if (view === 'teacher' && g.teacher?.name) set.add(g.teacher.name);
            if (view === 'level') set.add(levelKey(g));
        }
        return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
    }, [groups, view]);

    useEffect(() => { setFilter(view === 'all' ? '' : options[0] || ''); }, [view, options]);

    const sessions = allSessions.filter(s => {
        if (view === 'room') return s.group.room === filter;
        if (view === 'teacher') return s.group.teacher?.name === filter;
        if (view === 'level') return levelKey(s.group) === filter;
        return true;
    });

    const days = DAYS.filter((d, i) => i < 6 || sessions.some(s => s.day === d));
    const startH = Math.floor(Math.min(8 * 60, ...sessions.map(s => s.start)) / 60);
    const endH = Math.ceil(Math.max(20 * 60, ...sessions.map(s => s.end)) / 60);
    const hours = Array.from({ length: endH - startH }, (_, i) => startH + i);
    const ROW = 52;
    const withoutSlots = groups.filter(g => !(g.timeSlots || []).length);

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2"><CalendarDays /> Emploi du temps</h1>
                    <p className="text-sm text-gray-500">Toutes les séances des groupes. Les horaires se modifient dans <b>Groups › Modifier</b>.</p>
                </div>
                <button onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white border text-gray-700 font-semibold"><Printer size={18} /> Imprimer</button>
            </div>

            <div className="flex flex-wrap items-center gap-2 print:hidden">
                {([['all', 'Tout'], ['room', 'Par salle'], ['teacher', 'Par professeur'], ['level', 'Par niveau']] as [View, string][]).map(([v, l]) => (
                    <button key={v} onClick={() => setView(v)} className={`px-4 py-2 rounded-xl text-sm font-semibold border ${view === v ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-600'}`}>{l}</button>
                ))}
                {view !== 'all' && (
                    <select value={filter} onChange={e => setFilter(e.target.value)} className="px-3 py-2 rounded-xl border bg-white text-sm font-semibold">
                        {options.length === 0 && <option value="">Aucun</option>}
                        {options.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                )}
            </div>

            {conflicts.length > 0 && (
                <div className="rounded-2xl bg-red-50 border border-red-200 p-4 print:hidden">
                    <p className="font-bold text-red-700 flex items-center gap-2 mb-2"><AlertTriangle size={18} /> {conflicts.length} conflit(s) d&apos;horaire</p>
                    <ul className="text-sm text-red-700 space-y-1">{conflicts.map((c, i) => <li key={i}>• {describeConflict(c)}</li>)}</ul>
                </div>
            )}
            {withoutSlots.length > 0 && (
                <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 print:hidden">
                    {withoutSlots.length} groupe(s) sans horaire : {withoutSlots.map(g => g.name).join(', ')}
                </p>
            )}

            <h2 className="hidden print:block text-xl font-bold">Emploi du temps{filter ? ` — ${filter}` : ''}</h2>

            {loading ? <p className="text-gray-500">Chargement…</p> : sessions.length === 0 ? (
                <div className="rounded-2xl bg-white border p-10 text-center text-gray-500">Aucune séance programmée{filter ? ` pour ${filter}` : ''}.</div>
            ) : (
                <div className="bg-white rounded-2xl border p-3 overflow-x-auto">
                    <div className="min-w-[900px] grid" style={{ gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))` }}>
                        <div />
                        {days.map(d => <div key={d} className="text-center text-sm font-bold text-gray-700 pb-2">{d}</div>)}
                        <div>{hours.map(h => <div key={h} className="text-[11px] text-gray-400 text-right pr-2" style={{ height: ROW }}>{String(h).padStart(2, '0')}:00</div>)}</div>
                        {days.map(d => {
                            const { placed, lanes } = layoutDay(sessions.filter(s => s.day === d));
                            return (
                                <div key={d} className="relative border-l border-gray-100" style={{ height: hours.length * ROW }}>
                                    {hours.map(h => <div key={h} className="border-t border-gray-100" style={{ height: ROW }} />)}
                                    {placed.map(({ s, lane }) => {
                                        const c = colorOf(s.group);
                                        const conflict = conflictKeys.has(s.key);
                                        const top = ((s.start - startH * 60) / 60) * ROW;
                                        const height = Math.max(30, ((s.end - s.start) / 60) * ROW - 3);
                                        return (
                                            <div key={s.key} title={`${s.group.name} · ${s.startTime}–${s.endTime}`}
                                                className="absolute rounded-lg px-1.5 py-1 overflow-hidden text-[11px] leading-tight"
                                                style={{
                                                    top: top + 1, height, left: `calc(${(lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)`,
                                                    background: c.bg, borderLeft: `4px solid ${conflict ? '#dc2626' : c.border}`,
                                                    boxShadow: conflict ? '0 0 0 2px #dc2626' : undefined,
                                                }}>
                                                <p className="font-bold text-gray-900 truncate">{subjectOf(s.group)}</p>
                                                <p className="text-gray-600">{s.startTime}–{s.endTime}</p>
                                                {height > 50 && <p className="text-gray-600 truncate">{[s.group.room, s.group.teacher?.name].filter(Boolean).join(' · ')}</p>}
                                                {height > 66 && <p className="text-gray-500 truncate">{s.group.name}</p>}
                                            </div>
                                        );
                                    })}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            <div className="flex flex-wrap gap-3 text-xs text-gray-600 print:hidden">
                {[['Primaire', COLORS.PRIMAIRE], ['Collège', COLORS.COLLEGE], ['Lycée', COLORS.LYCEE], ['Formation Pro', COLORS.FORMATION]].map(([l, c]: any) => (
                    <span key={l} className="flex items-center gap-1.5"><span className="w-3 h-3 rounded" style={{ background: c.bg, border: `2px solid ${c.border}` }} />{l}</span>
                ))}
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded border-2 border-red-600" />Conflit</span>
            </div>
        </div>
    );
}
