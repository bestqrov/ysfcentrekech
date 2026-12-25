'use client';

import { Fragment, useCallback, useEffect, useState } from 'react';
import { UserCheck, Clock, AlertTriangle, XCircle, CalendarClock, Printer, ChevronDown, Undo2, CheckCircle2 } from 'lucide-react';
import api from '@/lib/api';

const pad = (n: number) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

const STATUS: Record<string, { label: string; cls: string; dot: string }> = {
    PRESENT: { label: "À l'heure", cls: 'bg-green-100 text-green-700', dot: 'bg-green-500' },
    LATE: { label: 'En retard', cls: 'bg-amber-100 text-amber-800', dot: 'bg-amber-500' },
    WAITING: { label: 'Pas encore arrivé', cls: 'bg-sky-100 text-sky-800', dot: 'bg-sky-500' },
    ABSENT: { label: 'Absent', cls: 'bg-red-100 text-red-700', dot: 'bg-red-500' },
    UPCOMING: { label: 'À venir', cls: 'bg-gray-100 text-gray-600', dot: 'bg-gray-400' },
    UNTRACKED: { label: 'Non suivi', cls: 'bg-gray-100 text-gray-500', dot: 'bg-gray-300' },
};
const METHOD: Record<string, string> = { CARD: 'Carte', QR: 'QR', AUTO: 'Auto (appel)', MANUAL: 'Manuel' };
const hm = (min: number) => `${Math.floor(min / 60)}h${pad(min % 60)}`;

// Admin: teachers' presence at their sessions — today (live) and the monthly report
export default function TeacherPresencePage() {
    const [tab, setTab] = useState<'day' | 'month'>('day');
    const [date, setDate] = useState(today());
    const [month, setMonth] = useState(today().slice(0, 7));
    const [board, setBoard] = useState<any>(null);
    const [report, setReport] = useState<any>(null);
    const [open, setOpen] = useState<string | null>(null);
    const [error, setError] = useState('');
    // /admin/presence-professeurs?tab=month opens the monthly report
    useEffect(() => { if (new URLSearchParams(window.location.search).get('tab') === 'month') setTab('month'); }, []);

    const loadDay = useCallback(() => {
        api.get('/teacher-attendance/day', { params: { date } }).then(r => { setBoard(r.data.data); setError(''); }).catch(e => setError(e?.response?.data?.error || 'Chargement impossible'));
    }, [date]);
    const loadMonth = useCallback(() => {
        api.get('/teacher-attendance/month', { params: { month } }).then(r => { setReport(r.data.data); setError(''); }).catch(e => setError(e?.response?.data?.error || 'Chargement impossible'));
    }, [month]);

    useEffect(() => { if (tab === 'day') { loadDay(); const t = setInterval(loadDay, 60000); return () => clearInterval(t); } }, [tab, loadDay]);
    useEffect(() => { if (tab === 'month') loadMonth(); }, [tab, loadMonth]);

    const markPresent = async (s: any) => {
        const time = prompt(`Heure d'arrivée de ${s.teacher} (HH:MM)`, s.startTime);
        if (!time) return;
        try {
            await api.post('/teacher-attendance/manual', { teacherId: s.teacherId, groupId: s.groupId, date, startTime: s.startTime, endTime: s.endTime, checkInTime: time });
            loadDay();
        } catch (e: any) { alert(e?.response?.data?.error || "Échec de l'enregistrement"); }
    };
    const undo = async (s: any) => {
        if (!confirm(`Annuler la présence de ${s.teacher} à ${s.startTime} ?`)) return;
        await api.delete(`/teacher-attendance/${s.attendanceId}`); loadDay();
    };

    const items = board?.items || [];
    const count = (st: string) => items.filter((i: any) => i.status === st).length;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2"><UserCheck className="text-blue-600" /> Présence des professeurs</h1>
                    <p className="text-gray-500 text-sm">Arrivées par carte (Pointage), QR de la réception, ou automatiquement quand le professeur fait l&apos;appel.</p>
                </div>
                <div className="flex gap-2 bg-white dark:bg-gray-800 border rounded-xl p-1">
                    {([['day', "Aujourd'hui"], ['month', 'Rapport du mois']] as const).map(([k, l]) => (
                        <button key={k} onClick={() => setTab(k)} className={`px-4 py-2 rounded-lg text-sm font-semibold ${tab === k ? 'bg-blue-600 text-white' : 'text-gray-600 dark:text-gray-300'}`}>{l}</button>
                    ))}
                </div>
            </div>

            {error && <p className="rounded-xl bg-red-50 text-red-700 p-3 text-sm">{error}</p>}

            {tab === 'day' && (
                <>
                    <div className="flex flex-wrap items-center gap-3">
                        <input type="date" value={date} onChange={e => setDate(e.target.value)} className="border rounded-xl px-3 py-2 bg-white dark:bg-gray-800" />
                        {board && <span className="text-sm text-gray-500 flex items-center gap-1"><Clock size={14} /> Heure du serveur : <b className="text-gray-800 dark:text-gray-200">{board.serverTime}</b></span>}
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                        {[['PRESENT', CheckCircle2], ['LATE', AlertTriangle], ['WAITING', Clock], ['ABSENT', XCircle], ['UPCOMING', CalendarClock]].map(([st, Icon]: any) => (
                            <div key={st} className="rounded-2xl bg-white dark:bg-gray-800 border p-4">
                                <p className="text-xs font-semibold text-gray-500 flex items-center gap-1.5"><Icon size={14} /> {STATUS[st].label}</p>
                                <p className="text-2xl font-black text-gray-900 dark:text-white">{count(st)}</p>
                            </div>
                        ))}
                    </div>
                    <div className="rounded-2xl bg-white dark:bg-gray-800 border overflow-x-auto">
                        <table className="table-cards w-full text-sm">
                            <thead className="bg-gray-50 dark:bg-gray-900 text-gray-500 text-xs uppercase">
                                <tr><th className="text-left p-3">Heure</th><th className="text-left p-3">Professeur</th><th className="text-left p-3">Séance</th><th className="text-left p-3">Statut</th><th className="text-left p-3">Arrivée</th><th className="p-3"></th></tr>
                            </thead>
                            <tbody className="divide-y dark:divide-gray-700">
                                {items.map((s: any, i: number) => (
                                    <tr key={i} className={s.status === 'ABSENT' ? 'bg-red-50/50 dark:bg-red-900/10' : ''}>
                                        <td data-label="Heure" className="p-3 font-bold whitespace-nowrap">{s.startTime}–{s.endTime}</td>
                                        <td data-title className="p-3 font-semibold">{s.teacher}</td>
                                        <td data-label="Séance" className="p-3 text-gray-600 dark:text-gray-300">{s.subject} · {s.group}{s.room ? ` · ${s.room}` : ''}</td>
                                        <td data-label="Statut" className="p-3"><span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full ${STATUS[s.status].cls}`}><span className={`w-1.5 h-1.5 rounded-full ${STATUS[s.status].dot}`} />{STATUS[s.status].label}{s.status === 'LATE' ? ` · ${s.lateMinutes} min` : ''}</span></td>
                                        <td data-label="Arrivée" className="p-3 text-gray-600 dark:text-gray-300 whitespace-nowrap">{s.checkInAt ? `${new Date(s.checkInAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} · ${METHOD[s.method] || s.method}` : '—'}</td>
                                        <td data-label="" className="p-3 text-right whitespace-nowrap">
                                            {s.attendanceId
                                                ? <button onClick={() => undo(s)} className="text-xs text-gray-500 hover:text-red-600 inline-flex items-center gap-1"><Undo2 size={14} /> Annuler</button>
                                                : s.status !== 'UPCOMING' && s.status !== 'UNTRACKED' && <button onClick={() => markPresent(s)} className="text-xs font-semibold text-blue-600 hover:underline">Marquer présent</button>}
                                        </td>
                                    </tr>
                                ))}
                                {board && !items.length && <tr><td colSpan={6} className="p-6 phone:p-4 text-center text-gray-500">Aucune séance programmée ce jour (horaires des groupes).</td></tr>}
                            </tbody>
                        </table>
                    </div>
                </>
            )}

            {tab === 'month' && (
                <>
                    <div className="flex flex-wrap items-center gap-3 print:hidden">
                        <input type="month" value={month} onChange={e => setMonth(e.target.value)} className="border rounded-xl px-3 py-2 bg-white dark:bg-gray-800" />
                        <button onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2 rounded-xl border bg-white dark:bg-gray-800 text-sm font-semibold"><Printer size={16} /> Imprimer</button>
                    </div>
                    <div className="rounded-2xl bg-white dark:bg-gray-800 border overflow-x-auto">
                        <table className="table-cards w-full text-sm">
                            <thead className="bg-gray-50 dark:bg-gray-900 text-gray-500 text-xs uppercase">
                                <tr><th className="text-left p-3">Professeur</th><th className="p-3">Séances prévues</th><th className="p-3">Présent</th><th className="p-3">Retards</th><th className="p-3">Absences</th><th className="p-3">Heures enseignées</th><th className="p-3">Assiduité</th><th className="p-3"></th></tr>
                            </thead>
                            <tbody className="divide-y dark:divide-gray-700">
                                {(report?.teachers || []).map((t: any) => {
                                    const rate = t.scheduled ? Math.round((t.attended / t.scheduled) * 100) : 100;
                                    return (
                                        <Fragment key={t.teacherId}>
                                            <tr className="text-center">
                                                <td data-title className="p-3 text-left font-semibold">{t.teacher}</td>
                                                <td data-label="Séances prévues" className="p-3">{t.scheduled}</td>
                                                <td data-label="Présent" className="p-3 font-bold text-green-700">{t.attended}</td>
                                                <td data-label="Retards" className="p-3">{t.late ? <span className="font-bold text-amber-700">{t.late} <span className="font-normal text-xs">({t.lateMinutes} min)</span></span> : 0}</td>
                                                <td data-label="Absences" className="p-3">{t.absent ? <span className="font-bold text-red-600">{t.absent}</span> : 0}</td>
                                                <td data-label="Heures enseignées" className="p-3 font-bold">{hm(t.minutesTaught)}</td>
                                                <td data-label="Assiduité" className="p-3"><span className={`text-xs font-bold px-2 py-0.5 rounded-full ${rate >= 95 ? 'bg-green-100 text-green-700' : rate >= 80 ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-700'}`}>{rate}%</span></td>
                                                <td data-label="" className="p-3 print:hidden"><button onClick={() => setOpen(open === t.teacherId ? null : t.teacherId)} className="text-gray-400 hover:text-gray-700"><ChevronDown size={18} className={open === t.teacherId ? 'rotate-180' : ''} /></button></td>
                                            </tr>
                                            {open === t.teacherId && (
                                                <tr><td colSpan={8} className="bg-gray-50 dark:bg-gray-900 p-3">
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                                        {t.sessions.map((x: any, i: number) => (
                                                            <div key={i} className="flex items-center justify-between rounded-lg bg-white dark:bg-gray-800 border px-3 py-2 text-xs">
                                                                <span>{new Date(x.date).toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: 'short' })} · {x.startTime} · {x.subject}</span>
                                                                <span className={`font-bold px-2 py-0.5 rounded-full ${STATUS[x.status]?.cls}`}>{STATUS[x.status]?.label}{x.status === 'LATE' ? ` ${x.lateMinutes}m` : ''}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </td></tr>
                                            )}
                                        </Fragment>
                                    );
                                })}
                                {report && !report.teachers.length && <tr><td colSpan={8} className="p-6 phone:p-4 text-center text-gray-500">Aucune séance programmée ce mois.</td></tr>}
                            </tbody>
                        </table>
                    </div>
                    <p className="text-xs text-gray-500">Retard : arrivée plus de 5 min après le début. Absent : aucune arrivée enregistrée. Les heures enseignées comptent les séances où le professeur était présent.{report?.trackingSince ? ` Suivi depuis le ${new Date(report.trackingSince).toLocaleDateString('fr-FR')} (les séances d'avant ne sont pas comptées).` : ''}</p>
                </>
            )}
        </div>
    );
}
