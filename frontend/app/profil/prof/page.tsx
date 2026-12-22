'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import api from '@/lib/api';
import {
    Card, ProfileShell, ProfileState, Stat, TEACHER_THEME, Timetable, TimetableEntry,
    dateLabel, nextSession, roomLabel, themeForLevel,
} from '@/components/profile/ProfileUI';

const LEVEL_LABEL = (l?: string | null) => themeForLevel(l).label || l || '';

function TeacherProfile() {
    const token = useSearchParams().get('t') || '';
    const [data, setData] = useState<any>(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!token) { setLoading(false); return; }
        api.get(`/public/teacher/${encodeURIComponent(token)}`)
            .then(res => setData(res.data?.data))
            .catch(e => setError(e?.response?.status === 404 ? '' : 'Impossible de charger le profil. Réessayez plus tard.'))
            .finally(() => setLoading(false));
    }, [token]);

    const theme = TEACHER_THEME;
    const entries: TimetableEntry[] = useMemo(() => (data?.groups || []).flatMap((g: any) =>
        g.timeSlots.map((t: any) => ({ ...t, title: g.subject, subtitle: [g.room && roomLabel(g.room), g.name].filter(Boolean).join(' · ') }))), [data]);

    if (loading || !data) return <ProfileState loading={loading} error={error} />;

    const t = data.teacher;
    const next = nextSession(entries);

    return (
        <ProfileShell school={data.school} theme={theme}>
            <section className="relative overflow-hidden rounded-3xl text-white p-6 sm:p-8 shadow-lg"
                style={{ background: `linear-gradient(120deg, ${theme.from}, ${theme.to})` }}>
                <div className="absolute -right-10 -top-10 w-48 h-48 rounded-full bg-white/10" />
                <div className="relative flex items-center gap-5">
                    {t.picture
                        ? <img src={t.picture} alt="" className="w-20 h-20 rounded-2xl object-cover ring-4 ring-white/30" />
                        : <div className="w-20 h-20 rounded-2xl bg-white/20 flex items-center justify-center text-3xl font-black ring-4 ring-white/30">{t.name?.charAt(0)}</div>}
                    <div className="min-w-0">
                        <p className="text-sm opacity-90">Espace professeur</p>
                        <h1 className="text-2xl sm:text-3xl font-black truncate">{t.name}</h1>
                        <div className="flex flex-wrap gap-2 mt-2 text-xs font-semibold">
                            {(t.specialties || []).map((s: string) => <span key={s} className="px-3 py-1 rounded-full bg-white/20">{s}</span>)}
                            {(t.levels || []).map((l: string) => <span key={l} className="px-3 py-1 rounded-full bg-white/10">{LEVEL_LABEL(l)}</span>)}
                        </div>
                    </div>
                </div>
                {next && (
                    <div className="relative mt-5 inline-block max-w-full bg-white/15 rounded-2xl px-4 py-2 text-sm leading-relaxed">
                        ⏰ Prochaine séance : <b>{next.title}</b> — {next.day} {next.startTime}{next.subtitle ? ` · ${next.subtitle}` : ''}
                    </div>
                )}
            </section>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <Stat theme={theme} icon="👥" label="Groupes" value={data.stats.groups} />
                <Stat theme={theme} icon="🎓" label="Élèves" value={data.stats.students} />
                <Stat theme={theme} icon="⏱️" label="Heures / semaine" value={data.stats.weeklyHours || '—'} />
                <Stat theme={theme} icon="📆" label="Depuis" value={new Date(t.since).getFullYear()} hint={dateLabel(t.since)} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2">
                    <Card title="📅 Mon emploi du temps">
                        <Timetable entries={entries} theme={theme} />
                    </Card>
                </div>
                <div className="space-y-5">
                    <Card title="👥 Mes groupes">
                        {data.groups.length === 0 ? <p className="text-sm text-gray-500">Aucun groupe attribué.</p> : (
                            <div className="space-y-3">
                                {data.groups.map((g: any) => {
                                    const gt = themeForLevel(g.level, g.type === 'FORMATION');
                                    return (
                                        <div key={g.id} className="rounded-2xl p-3 border" style={{ borderColor: gt.ring, background: gt.soft }}>
                                            <p className="font-bold text-gray-900">{g.subject}</p>
                                            <p className="text-xs text-gray-500">{g.name}{gt.label ? ` · ${gt.label}` : ''}</p>
                                            <div className="flex flex-wrap gap-2 mt-2 text-xs text-gray-600">
                                                <span>🎓 {g.students} élève(s)</span>
                                                {g.room && <span>🚪 {roomLabel(g.room)}</span>}
                                            </div>
                                            {g.whatsappUrl && (
                                                <a href={g.whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-block mt-2 text-xs font-semibold text-green-700 bg-white px-3 py-1.5 rounded-full">💬 Groupe WhatsApp</a>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </Card>
                    <Card title="🌴 Vacances à venir">
                        {data.holidays.length === 0 ? <p className="text-xs text-gray-400">Aucune vacance prévue prochainement.</p> : (
                            <div className="space-y-2">
                                {data.holidays.map((h: any, i: number) => (
                                    <div key={i} className="rounded-2xl p-3 border" style={{ background: theme.soft, borderColor: theme.ring }}>
                                        <p className="text-sm font-bold" style={{ color: theme.text }}>{h.label}</p>
                                        <p className="text-xs text-gray-600">Du {dateLabel(h.start)} au {dateLabel(h.end)}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>
                </div>
            </div>
        </ProfileShell>
    );
}

export default function TeacherProfilePage() {
    return (
        <Suspense fallback={<ProfileState loading error="" />}>
            <TeacherProfile />
        </Suspense>
    );
}
