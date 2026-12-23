'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import api from '@/lib/api';
import {
    Badge, Card, ProfileShell, ProfileState, Stat, Timetable, TimetableEntry,
    dateLabel, monthLabel, nextSession, roomLabel, themeForLevel,
} from '@/components/profile/ProfileUI';
import LearningCards from '@/components/profile/LearningCards';

const STATUS: Record<string, { label: string; color: 'green' | 'amber' | 'red' }> = {
    PAID: { label: 'Payé', color: 'green' },
    PARTIAL: { label: 'Partiel', color: 'amber' },
    PENDING: { label: 'Non payé', color: 'red' },
};

function StudentProfile() {
    const token = useSearchParams().get('t') || '';
    const [data, setData] = useState<any>(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!token) { setLoading(false); return; }
        api.get(`/public/student/${encodeURIComponent(token)}`)
            .then(res => setData(res.data?.data))
            .catch(e => setError(e?.response?.status === 404 ? '' : 'Impossible de charger le profil. Réessayez plus tard.'))
            .finally(() => setLoading(false));
    }, [token]);

    const isFormation = !!data && data.groups.length > 0 && data.groups.every((g: any) => g.type === 'FORMATION') && !data.student.schoolLevel;
    const theme = themeForLevel(data?.student?.schoolLevel, isFormation);

    const entries: TimetableEntry[] = useMemo(() => (data?.groups || []).flatMap((g: any) =>
        g.timeSlots.map((t: any) => ({ ...t, title: g.subject, subtitle: [g.room && roomLabel(g.room), g.teacher].filter(Boolean).join(' · ') }))), [data]);

    // Fees grouped by month: one row per month with each subject's status
    const months = useMemo(() => {
        const map = new Map<string, any[]>();
        for (const t of data?.tuition || []) map.set(t.month, [...(map.get(t.month) || []), t]);
        return Array.from(map.entries());
    }, [data]);

    if (loading || !data) return <ProfileState loading={loading} error={error} />;

    const s = data.student;
    const next = nextSession(entries);
    const fullName = `${s.name} ${s.surname}`.trim();

    return (
        <ProfileShell school={data.school} theme={theme}>
            {/* Hero */}
            <section className="relative overflow-hidden rounded-3xl text-white p-6 sm:p-8 shadow-lg"
                style={{ background: `linear-gradient(120deg, ${theme.from}, ${theme.to})` }}>
                <div className="absolute -right-10 -top-10 w-48 h-48 rounded-full bg-white/10" />
                <div className="absolute right-24 -bottom-16 w-40 h-40 rounded-full bg-white/10" />
                <div className="relative flex items-center gap-5">
                    {s.photo
                        ? <img src={s.photo} alt="" className="w-20 h-20 rounded-2xl object-cover ring-4 ring-white/30" />
                        : <div className="w-20 h-20 rounded-2xl bg-white/20 flex items-center justify-center text-3xl font-black ring-4 ring-white/30">{s.name?.charAt(0)}</div>}
                    <div className="min-w-0">
                        <p className="text-sm opacity-90">Bienvenue 👋</p>
                        <h1 className="text-2xl sm:text-3xl font-black truncate">{fullName}</h1>
                        <div className="flex flex-wrap gap-2 mt-2 text-xs font-semibold">
                            {theme.label && <span className="px-3 py-1 rounded-full bg-white/20">{theme.label}</span>}
                            {s.currentSchool && <span className="px-3 py-1 rounded-full bg-white/20">🏫 {s.currentSchool}</span>}
                            <span className="px-3 py-1 rounded-full bg-white/20">Inscrit depuis {dateLabel(s.since)}</span>
                        </div>
                    </div>
                </div>
                {next && (
                    <div className="relative mt-5 inline-block max-w-full bg-white/15 rounded-2xl px-4 py-2 text-sm leading-relaxed">
                        ⏰ Prochain cours : <b>{next.title}</b> — {next.day} {next.startTime}{next.subtitle ? ` · ${next.subtitle}` : ''}
                    </div>
                )}
            </section>

            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <Stat theme={theme} icon="✅" label="Présence" value={data.stats.attendanceRate === null ? '—' : `${data.stats.attendanceRate}%`} hint={`${data.stats.presentSessions} séance(s) présentes`} />
                <Stat theme={theme} icon="💳" label="Mois payés" value={data.stats.paidMonths} hint={data.reminders.totalDue > 0 ? `Reste : ${data.reminders.totalDue} DH` : 'À jour'} />
                <Stat theme={theme} icon="📚" label="Matières / groupes" value={data.groups.length || s.subjects.length} />
                <Stat theme={theme} icon="⏱️" label="Heures / semaine" value={data.stats.weeklyHours || '—'} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 space-y-5">
                    <Card title="📅 Emploi du temps">
                        <Timetable entries={entries} theme={theme} />
                    </Card>

                    <Card title="💳 Paiements mensuels">
                        {months.length === 0 ? <p className="text-sm text-gray-500">Aucune mensualité enregistrée.</p> : (
                            <div className="divide-y divide-gray-100">
                                {months.map(([m, rows]) => (
                                    <div key={m} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-semibold text-gray-800 capitalize">{monthLabel(m)}</span>
                                        <div className="flex flex-wrap gap-1.5 justify-end">
                                            {rows.map((r: any, i: number) => (
                                                <span key={i} className="flex items-center gap-1.5 text-xs">
                                                    <span className="text-gray-500">{r.subject}</span>
                                                    {r.status !== 'PAID' && m > new Date().toISOString().slice(0, 7)
                                                        ? <Badge color="gray">À venir</Badge>
                                                        : <Badge color={STATUS[r.status]?.color || 'gray'}>{STATUS[r.status]?.label || r.status}</Badge>}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                        {data.payments.length > 0 && (
                            <details className="mt-4">
                                <summary className="text-sm font-semibold cursor-pointer" style={{ color: theme.text }}>Historique des versements ({data.payments.length})</summary>
                                <div className="mt-2 divide-y divide-gray-100">
                                    {data.payments.map((p: any, i: number) => (
                                        <div key={i} className="py-2 flex justify-between text-sm">
                                            <span className="text-gray-600">{dateLabel(p.date)} · {p.note || p.method}</span>
                                            <b>{p.amount} DH</b>
                                        </div>
                                    ))}
                                </div>
                            </details>
                        )}
                    </Card>

                    {data.learning && <LearningCards learning={data.learning} token={token} theme={theme} />}

                    <Card title="✅ Présence">
                        {data.attendance.length === 0 ? <p className="text-sm text-gray-500">La présence n&apos;a pas encore été saisie.</p> : (
                            <div className="space-y-3">
                                {data.attendance.map((a: any, i: number) => (
                                    <div key={i} className="rounded-2xl border border-gray-100 p-3">
                                        <div className="flex flex-wrap justify-between gap-2 mb-2">
                                            <span className="font-semibold text-gray-800 capitalize">{monthLabel(a.month)}</span>
                                            <span className="text-xs text-gray-500">{a.subject || a.group}</span>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {a.weeks.map((w: any, k: number) => (
                                                <div key={k} className="text-center">
                                                    <p className="text-[10px] text-gray-400 mb-1">S{k + 1}</p>
                                                    <div className="flex gap-1">
                                                        {[w.s1, w.s2].map((ok: boolean, j: number) => {
                                                            const held = (j === 0 ? w.held1 : w.held2) ?? w.counted;
                                                            return (
                                                                <span key={j} className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${!held ? 'bg-gray-50 text-gray-300' : ok ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                                                                    {!held ? '·' : ok ? '✓' : '✗'}
                                                                </span>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                        {a.observation && <p className="text-xs text-gray-600 mt-2">📝 {a.observation}</p>}
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>
                </div>

                <div className="space-y-5 order-first lg:order-none">
                    <Card title="🔔 Rappels">
                        <div className="space-y-3">
                            {(data.learning?.announcements || []).map((a: any) => (
                                <div key={a.id} className="rounded-2xl bg-blue-50 border border-blue-100 p-3">
                                    <p className="text-sm font-bold text-blue-800">📢 {a.title}</p>
                                    <p className="text-xs text-gray-700 whitespace-pre-line">{a.message}</p>
                                    <p className="text-[10px] text-gray-400 mt-1">{dateLabel(a.createdAt)}</p>
                                </div>
                            ))}
                            {data.reminders.unpaid.length > 0 ? (
                                <div className="rounded-2xl bg-red-50 border border-red-100 p-3">
                                    <p className="text-sm font-bold text-red-700 mb-1">Paiement en attente : {data.reminders.totalDue} DH</p>
                                    <ul className="text-xs text-red-700 space-y-0.5">
                                        {data.reminders.unpaid.slice(0, 6).map((u: any, i: number) => (
                                            <li key={i} className="capitalize">• {monthLabel(u.month)} — {u.subject} : {u.remaining} DH</li>
                                        ))}
                                    </ul>
                                </div>
                            ) : (
                                <div className="rounded-2xl bg-green-50 border border-green-100 p-3 text-sm font-semibold text-green-700">✔ Tous les paiements sont à jour</div>
                            )}
                            {data.reminders.holidays.map((h: any, i: number) => (
                                <div key={i} className="rounded-2xl p-3 border" style={{ background: theme.soft, borderColor: theme.ring }}>
                                    <p className="text-sm font-bold" style={{ color: theme.text }}>🌴 {h.label}</p>
                                    <p className="text-xs text-gray-600">Du {dateLabel(h.start)} au {dateLabel(h.end)}</p>
                                </div>
                            ))}
                            {data.reminders.holidays.length === 0 && <p className="text-xs text-gray-400">Aucune vacance prévue prochainement.</p>}
                        </div>
                    </Card>

                    <Card title="📚 Mes cours">
                        {data.groups.length === 0 ? <p className="text-sm text-gray-500">Pas encore affecté à un groupe.</p> : (
                            <div className="space-y-3">
                                {data.groups.map((g: any) => (
                                    <div key={g.id} className="rounded-2xl p-3 border border-gray-100">
                                        <p className="font-bold text-gray-900">{g.subject}</p>
                                        <p className="text-xs text-gray-500">{g.name}</p>
                                        <div className="flex flex-wrap gap-2 mt-2 text-xs text-gray-600">
                                            {g.teacher && <span>👨‍🏫 {g.teacher}</span>}
                                            {g.room && <span>🚪 {roomLabel(g.room)}</span>}
                                        </div>
                                        {g.whatsappUrl && (
                                            <a href={g.whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-block mt-2 text-xs font-semibold text-green-700 bg-green-50 px-3 py-1.5 rounded-full">💬 Groupe WhatsApp</a>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>

                    {data.inscriptions.length > 0 && (
                        <Card title="🧾 Inscriptions">
                            <div className="divide-y divide-gray-100">
                                {data.inscriptions.map((i: any, k: number) => (
                                    <div key={k} className="py-2 flex justify-between text-sm">
                                        <span className="text-gray-600">{i.type === 'FORMATION' ? i.category : 'Soutien scolaire'} · {dateLabel(i.date)}</span>
                                        <b>{i.amount} DH</b>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    )}
                </div>
            </div>
        </ProfileShell>
    );
}

export default function StudentProfilePage() {
    return (
        <Suspense fallback={<ProfileState loading error="" />}>
            <StudentProfile />
        </Suspense>
    );
}
