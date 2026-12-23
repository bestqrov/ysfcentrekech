'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import api from '@/lib/api';
import {
    Card, ProfileShell, ProfileState, Stat, Timetable, TimetableEntry,
    dateLabel, monthLabel, nextSession, roomLabel, themeForLevel,
} from '@/components/profile/ProfileUI';
import LearningCards from '@/components/profile/LearningCards';

const FAMILY_THEME = { label: 'Famille', from: '#0f766e', to: '#134e4a', soft: '#f0fdfa', text: '#0f766e', ring: '#99f6e4' };

function FamilyProfile() {
    const token = useSearchParams().get('t') || '';
    const [data, setData] = useState<any>(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [active, setActive] = useState(0);

    useEffect(() => {
        if (!token) { setLoading(false); return; }
        api.get(`/public/family/${encodeURIComponent(token)}`)
            .then(res => setData(res.data?.data))
            .catch(e => setError(e?.response?.status === 404 ? '' : 'Impossible de charger la page. Réessayez plus tard.'))
            .finally(() => setLoading(false));
    }, [token]);

    const child = data?.children?.[active];
    const isTrainee = (c: any) => !!c && c.groups.length > 0 && c.groups.every((g: any) => g.type === 'FORMATION') && !c.student.schoolLevel;
    const theme = child ? themeForLevel(child.student.schoolLevel, isTrainee(child)) : FAMILY_THEME;
    const entries: TimetableEntry[] = useMemo(() => (child?.groups || []).flatMap((g: any) =>
        g.timeSlots.map((t: any) => ({ ...t, title: g.subject, subtitle: [g.room && roomLabel(g.room), g.teacher].filter(Boolean).join(' · ') }))), [child]);

    if (loading || !data) return <ProfileState loading={loading} error={error} />;

    const next = nextSession(entries);

    return (
        <ProfileShell school={data.school} theme={FAMILY_THEME}>
            {/* Family header */}
            <section className="relative overflow-hidden rounded-3xl text-white p-6 sm:p-8 shadow-lg" style={{ background: `linear-gradient(120deg, ${FAMILY_THEME.from}, ${FAMILY_THEME.to})` }}>
                <div className="absolute -right-10 -top-10 w-48 h-48 rounded-full bg-white/10" />
                <p className="text-sm opacity-90">Espace famille 👨‍👩‍👧</p>
                <h1 className="text-2xl sm:text-3xl font-black">{data.parentName ? `Bonjour ${data.parentName}` : 'Bonjour'}</h1>
                <p className="text-sm opacity-90 mt-1">{data.children.length} enfant(s) inscrit(s)</p>
                <div className={`relative mt-4 inline-block rounded-2xl px-4 py-2 text-sm font-semibold ${data.totalDue > 0 ? 'bg-red-500/90' : 'bg-white/20'}`}>
                    {data.totalDue > 0 ? `💳 Total à régler : ${data.totalDue} DH` : '✔ Tous les paiements sont à jour'}
                </div>
            </section>

            {/* Notifications + holidays */}
            {(data.announcements.length > 0 || data.holidays.length > 0) && (
                <Card title="🔔 Informations de l'établissement">
                    <div className="space-y-2">
                        {data.announcements.map((a: any) => (
                            <div key={a.id} className="rounded-2xl bg-blue-50 border border-blue-100 p-3">
                                <p className="text-sm font-bold text-blue-800">📢 {a.title}</p>
                                <p className="text-sm text-gray-700 whitespace-pre-line">{a.message}</p>
                                <p className="text-[10px] text-gray-400 mt-1">{dateLabel(a.createdAt)}</p>
                            </div>
                        ))}
                        {data.holidays.map((h: any, i: number) => (
                            <div key={i} className="rounded-2xl p-3 border bg-teal-50 border-teal-100">
                                <p className="text-sm font-bold text-teal-800">🌴 {h.label}</p>
                                <p className="text-xs text-gray-600">Du {dateLabel(h.start)} au {dateLabel(h.end)}</p>
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {/* Children tabs */}
            <div className="flex gap-2 overflow-x-auto pb-1">
                {data.children.map((c: any, i: number) => {
                    const t = themeForLevel(c.student.schoolLevel, isTrainee(c));
                    const due = c.reminders?.totalDue || 0;
                    return (
                        <button key={c.token} onClick={() => setActive(i)}
                            className="shrink-0 flex items-center gap-2 rounded-2xl px-4 py-2.5 border-2 font-semibold text-sm"
                            style={i === active ? { background: `linear-gradient(120deg, ${t.from}, ${t.to})`, color: '#fff', borderColor: 'transparent' } : { background: '#fff', borderColor: t.ring, color: t.text }}>
                            {c.student.photo ? <img src={c.student.photo} alt="" className="w-7 h-7 rounded-full object-cover" /> : <span className="w-7 h-7 rounded-full bg-white/30 flex items-center justify-center">{c.student.name.charAt(0)}</span>}
                            {c.student.name}
                            {due > 0 && <span className="w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-white" />}
                        </button>
                    );
                })}
            </div>

            {child && (
                <>
                    <section className="rounded-3xl text-white p-5 shadow" style={{ background: `linear-gradient(120deg, ${theme.from}, ${theme.to})` }}>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="text-xl font-black">{child.student.name} {child.student.surname}</h2>
                                <p className="text-sm opacity-90">{theme.label}{child.student.currentSchool ? ` · ${child.student.currentSchool}` : ''}</p>
                            </div>
                            <a href={`/profil/eleve?t=${encodeURIComponent(child.token)}`} className="text-sm font-semibold bg-white/20 rounded-full px-4 py-1.5">Profil complet →</a>
                        </div>
                        {next && <p className="mt-3 text-sm bg-white/15 rounded-2xl px-4 py-2 inline-block">⏰ Prochain cours : <b>{next.title}</b> — {next.day} {next.startTime}{next.subtitle ? ` · ${next.subtitle}` : ''}</p>}
                    </section>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                        <Stat theme={theme} icon="✅" label="Présence" value={child.stats.attendanceRate === null ? '—' : `${child.stats.attendanceRate}%`} hint={`${child.stats.presentSessions} séance(s)`} />
                        <Stat theme={theme} icon="💳" label="Reste à payer" value={`${child.reminders.totalDue} DH`} hint={child.reminders.totalDue > 0 ? child.reminders.unpaid.map((u: any) => monthLabel(u.month)).slice(0, 2).join(', ') : 'À jour'} />
                        <Stat theme={theme} icon="📝" label="Contrôles" value={child.learning.exams.length} hint={child.learning.exams[0] && child.learning.exams[0].score !== null ? `Dernier : ${child.learning.exams[0].score}/${child.learning.exams[0].maxScore}` : undefined} />
                        <Stat theme={theme} icon="📚" label="Cours" value={child.learning.materials.length} />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                        <div className="lg:col-span-2 space-y-5">
                            <Card title="📅 Emploi du temps"><Timetable entries={entries} theme={theme} /></Card>
                            <LearningCards learning={child.learning} token={child.token} theme={theme} />
                        </div>
                        <div className="space-y-5 order-first lg:order-none">
                            {child.reminders.unpaid.length > 0 && (
                                <Card title="💳 Paiements en attente">
                                    <ul className="text-sm text-red-700 space-y-1">
                                        {child.reminders.unpaid.map((u: any, i: number) => <li key={i} className="capitalize">• {monthLabel(u.month)} — {u.subject} : {u.remaining} DH</li>)}
                                    </ul>
                                </Card>
                            )}
                            <Card title="📚 Cours de l'enfant">
                                {child.groups.length === 0 ? <p className="text-sm text-gray-500">Pas encore affecté à un groupe.</p> : (
                                    <div className="space-y-2">
                                        {child.groups.map((g: any) => (
                                            <div key={g.id} className="rounded-2xl border border-gray-100 p-3">
                                                <p className="font-bold text-gray-900">{g.subject}</p>
                                                <p className="text-xs text-gray-500">{[g.teacher, g.room && roomLabel(g.room)].filter(Boolean).join(' · ')}</p>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </Card>
                        </div>
                    </div>
                </>
            )}
        </ProfileShell>
    );
}

export default function FamilyProfilePage() {
    return (
        <Suspense fallback={<ProfileState loading error="" />}>
            <FamilyProfile />
        </Suspense>
    );
}
