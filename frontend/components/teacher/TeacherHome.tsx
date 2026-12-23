'use client';

import { useEffect, useState } from 'react';
import HolidayList from '@/components/HolidayList';
import { Users, BookOpen, ClipboardList, GraduationCap, Wallet, Bell } from 'lucide-react';
import api from '@/lib/api';
import { TSpace, fmtDate, monthLabel } from './types';
import TeacherCheckIn from './TeacherCheckIn';

export default function TeacherHome({ space, onGo, allowed = () => true }: { space: TSpace; onGo: (tab: string) => void; allowed?: (tab: string) => boolean }) {
    const [dash, setDash] = useState<any>(null);
    useEffect(() => { api.get('/teacher-space/dashboard').then(r => setDash(r.data.data)).catch(() => { }); }, []);
    const c = space.current;
    const cg = c ? space.groups.find(g => g.id === c.groupId) : null;

    return (
        <div className="space-y-4">
            <section className="rounded-3xl text-white p-5 shadow-lg" style={{ background: 'linear-gradient(120deg,#0ea5e9,#1e3a8a)' }}>
                <p className="text-sm opacity-90">Bonjour {space.teacher.name} 👋</p>
                {c ? (
                    <>
                        <h1 className="text-2xl font-black mt-1">{c.subject}</h1>
                        <p className="text-sm opacity-90">{c.group} · {c.startTime}–{c.endTime}{c.room ? ` · ${c.room}` : ''}</p>
                        {allowed('presence') && <button onClick={() => onGo('presence')} className="mt-3 inline-flex items-center gap-2 bg-white/20 rounded-full px-4 py-1.5 text-sm font-semibold">
                            <Users size={16} /> {cg?.students.filter(s => s.present).length || 0} / {cg?.students.length || 0} présents — faire l&apos;appel
                        </button>}
                    </>
                ) : <h1 className="text-xl font-bold mt-1">Pas de séance en cours</h1>}
            </section>

            <TeacherCheckIn />

            <div className="grid grid-cols-2 gap-3">
                {[
                    { icon: Users, label: 'Groupes', v: dash?.counts.groups ?? space.groups.length, tab: 'emploi' },
                    { icon: GraduationCap, label: 'Élèves', v: dash?.counts.students ?? '—', tab: allowed('eleves') ? 'eleves' : 'presence' },
                    { icon: BookOpen, label: 'Cours partagés', v: dash?.counts.materials ?? '—', tab: 'cours' },
                    { icon: ClipboardList, label: 'Contrôles', v: dash?.counts.exams ?? '—', tab: 'controles' },
                ].map(x => (
                    <button key={x.label} onClick={() => allowed(x.tab) && onGo(x.tab)} className="rounded-2xl bg-white border p-4 text-left">
                        <x.icon className="text-sky-600 mb-2" size={22} />
                        <p className="text-2xl font-black text-gray-900">{x.v}</p>
                        <p className="text-xs font-semibold text-gray-500">{x.label}</p>
                    </button>
                ))}
            </div>

            {/* Salary: hidden when the admin closed "Mon salaire" (dashboard returns salary: null) */}
            {(!dash || dash.salary) && <section className="rounded-3xl bg-white border p-4">
                <p className="font-bold text-gray-900 flex items-center gap-2 mb-3"><Wallet size={18} className="text-emerald-600" /> Mon salaire (année scolaire)</p>
                {!dash ? <p className="text-sm text-gray-400">Chargement…</p> : (
                    <>
                        <div className="grid grid-cols-2 gap-2 mb-3">
                            <div className="rounded-2xl bg-emerald-50 p-3"><p className="text-xs text-emerald-700 font-semibold">Reçu</p><p className="text-xl font-black text-emerald-700">{dash.salary.totalPaid} DH</p></div>
                            <div className={`rounded-2xl p-3 ${dash.salary.totalRemaining > 0 ? 'bg-amber-50' : 'bg-gray-50'}`}><p className={`text-xs font-semibold ${dash.salary.totalRemaining > 0 ? 'text-amber-700' : 'text-gray-500'}`}>Reste à recevoir</p><p className={`text-xl font-black ${dash.salary.totalRemaining > 0 ? 'text-amber-700' : 'text-gray-700'}`}>{dash.salary.totalRemaining} DH</p></div>
                        </div>
                        {dash.salary.items.length === 0 ? <p className="text-sm text-gray-500">Aucun salaire enregistré pour le moment.</p> : (
                            <div className="divide-y">
                                {dash.salary.items.map((i: any) => (
                                    <div key={i.month} className="py-2 flex items-center justify-between text-sm">
                                        <span className="capitalize text-gray-700">{monthLabel(i.month)}</span>
                                        <span className="flex items-center gap-2">
                                            <b>{i.amount} DH</b>
                                            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${i.status === 'PAID' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>{i.status === 'PAID' ? 'Payé' : 'En attente'}</span>
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </>
                )}
            </section>}

            <section className="rounded-3xl bg-white border p-4">
                <p className="font-bold text-gray-900 mb-3">🌴 Vacances &amp; jours fériés</p>
                {!dash ? <p className="text-sm text-gray-400">Chargement…</p> : <HolidayList holidays={dash.holidays || []} calendar={dash.holidayCalendar} />}
            </section>

            <section className="rounded-3xl bg-white border p-4">
                <p className="font-bold text-gray-900 flex items-center gap-2 mb-3"><Bell size={18} className="text-sky-600" /> Notifications de l&apos;administration</p>
                {!dash ? <p className="text-sm text-gray-400">Chargement…</p> : dash.announcements.length === 0 ? <p className="text-sm text-gray-500">Aucune notification.</p> : (
                    <div className="space-y-2">
                        {dash.announcements.map((a: any) => (
                            <div key={a.id} className="rounded-2xl bg-sky-50 border border-sky-100 p-3">
                                <p className="text-sm font-bold text-gray-900">{a.title}</p>
                                <p className="text-sm text-gray-700 whitespace-pre-line">{a.message}</p>
                                <p className="text-[11px] text-gray-400 mt-1">{fmtDate(a.createdAt)}</p>
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}
