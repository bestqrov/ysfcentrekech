'use client';

import React from 'react';
import SchoolLogo from '@/components/SchoolLogo';
import { PLATFORM_NAME, copyrightLine } from '@/lib/platform';

// ---------- Theme by school level ----------
export interface ProfileTheme { label: string; from: string; to: string; soft: string; text: string; ring: string }

export const themeForLevel = (level?: string | null, isFormation = false): ProfileTheme => {
    const n = String(level || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
    if (isFormation) return { label: 'Formation Professionnelle', from: '#f97316', to: '#c2410c', soft: '#fff7ed', text: '#c2410c', ring: '#fed7aa' };
    if (n.startsWith('PRIMAIRE')) return { label: 'Primaire', from: '#10b981', to: '#047857', soft: '#ecfdf5', text: '#047857', ring: '#a7f3d0' };
    if (n.startsWith('COLLEGE')) return { label: 'Collège', from: '#3b82f6', to: '#1d4ed8', soft: '#eff6ff', text: '#1d4ed8', ring: '#bfdbfe' };
    if (n.startsWith('LYCEE') || n.includes('BAC')) return { label: 'Lycée', from: '#8b5cf6', to: '#6d28d9', soft: '#f5f3ff', text: '#6d28d9', ring: '#ddd6fe' };
    return { label: '', from: '#6366f1', to: '#4338ca', soft: '#eef2ff', text: '#4338ca', ring: '#c7d2fe' };
};

export const TEACHER_THEME: ProfileTheme = { label: 'Professeur', from: '#0ea5e9', to: '#1e3a8a', soft: '#f0f9ff', text: '#0369a1', ring: '#bae6fd' };

// ---------- Small building blocks ----------
export const Card: React.FC<{ title?: React.ReactNode; action?: React.ReactNode; className?: string; children: React.ReactNode }> = ({ title, action, className = '', children }) => (
    <section className={`bg-white rounded-3xl shadow-sm border border-gray-100 p-5 sm:p-6 ${className}`}>
        {(title || action) && (
            <div className="flex items-center justify-between mb-4">
                {title && <h2 className="text-base sm:text-lg font-bold text-gray-900">{title}</h2>}
                {action}
            </div>
        )}
        {children}
    </section>
);

export const Stat: React.FC<{ label: string; value: React.ReactNode; hint?: string; icon: string; theme: ProfileTheme }> = ({ label, value, hint, icon, theme }) => (
    <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-4 sm:p-5 flex items-center gap-4">
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0" style={{ background: theme.soft }}>{icon}</div>
        <div className="min-w-0">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</p>
            <p className="text-2xl font-black text-gray-900 leading-tight">{value}</p>
            {hint && <p className="text-xs text-gray-400 truncate">{hint}</p>}
        </div>
    </div>
);

export const Badge: React.FC<{ color: 'green' | 'amber' | 'red' | 'gray'; children: React.ReactNode }> = ({ color, children }) => {
    const c = { green: 'bg-green-100 text-green-700', amber: 'bg-amber-100 text-amber-700', red: 'bg-red-100 text-red-700', gray: 'bg-gray-100 text-gray-600' }[color];
    return <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${c}`}>{children}</span>;
};

// "A1" -> "Salle A1", "Salle A1" stays as is
export const roomLabel = (r?: string | null) => (!r ? '' : /^salle\b/i.test(r.trim()) ? r.trim() : `Salle ${r.trim()}`);

export const monthLabel = (m: string) => {
    const [y, mo] = m.split('-').map(Number);
    return new Date(y, (mo || 1) - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
};

export const dateLabel = (d: string | Date) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });

// ---------- Weekly timetable ----------
export interface TimetableEntry { day: string; startTime: string; endTime: string; title: string; subtitle?: string }

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const todayName = () => DAYS[(new Date().getDay() + 6) % 7];

// Next upcoming session (today later, or the next days of the week)
export const nextSession = (entries: TimetableEntry[]) => {
    if (!entries.length) return null;
    const now = new Date();
    const nowDay = (now.getDay() + 6) % 7;
    const nowMin = now.getHours() * 60 + now.getMinutes();
    let best: { e: TimetableEntry; delta: number } | null = null;
    for (const e of entries) {
        const d = DAYS.indexOf(e.day);
        if (d < 0) continue;
        let delta = (d - nowDay) * 1440 + toMin(e.startTime) - nowMin;
        if (delta < 0) delta += 7 * 1440;
        if (!best || delta < best.delta) best = { e, delta };
    }
    return best?.e || null;
};

export const Timetable: React.FC<{ entries: TimetableEntry[]; theme: ProfileTheme }> = ({ entries, theme }) => {
    if (!entries.length) {
        return <p className="text-sm text-gray-500 py-6 text-center">Aucune séance programmée pour le moment.</p>;
    }
    const days = DAYS.filter((d, i) => i < 6 || entries.some(e => e.day === d)); // Sunday only if used
    const start = Math.min(8 * 60, ...entries.map(e => toMin(e.startTime)));
    const end = Math.max(19 * 60, ...entries.map(e => toMin(e.endTime)));
    const startH = Math.floor(start / 60), endH = Math.ceil(end / 60);
    const hours = Array.from({ length: endH - startH }, (_, i) => startH + i);
    const ROW = 44; // px per hour
    const today = todayName();

    return (
        <div className="overflow-x-auto -mx-1">
            <div className="min-w-[640px] px-1">
                <div className="grid" style={{ gridTemplateColumns: `48px repeat(${days.length}, minmax(0, 1fr))` }}>
                    <div />
                    {days.map(d => (
                        <div key={d} className="text-center text-xs font-bold pb-2" style={{ color: d === today ? theme.text : '#6b7280' }}>
                            {d}{d === today && <span className="block text-[10px] font-semibold">aujourd&apos;hui</span>}
                        </div>
                    ))}
                    <div className="relative">
                        {hours.map(h => (
                            <div key={h} className="text-[10px] text-gray-400 text-right pr-2" style={{ height: ROW }}>{String(h).padStart(2, '0')}:00</div>
                        ))}
                    </div>
                    {days.map(d => (
                        <div key={d} className="relative border-l border-gray-100" style={{ height: hours.length * ROW, background: d === today ? theme.soft : undefined }}>
                            {hours.map(h => <div key={h} className="border-t border-gray-100" style={{ height: ROW }} />)}
                            {entries.filter(e => e.day === d).map((e, i) => {
                                const top = ((toMin(e.startTime) - startH * 60) / 60) * ROW;
                                const height = Math.max(26, ((toMin(e.endTime) - toMin(e.startTime)) / 60) * ROW - 3);
                                return (
                                    <div key={i} className="absolute left-1 right-1 rounded-xl px-2 py-1 text-white shadow-sm overflow-hidden"
                                        style={{ top: top + 1, height, background: `linear-gradient(135deg, ${theme.from}, ${theme.to})` }}>
                                        <p className="text-[11px] font-bold leading-tight truncate">{e.title}</p>
                                        <p className="text-[10px] opacity-90 leading-tight">{e.startTime}–{e.endTime}</p>
                                        {e.subtitle && height > 44 && <p className="text-[10px] opacity-80 leading-tight truncate">{e.subtitle}</p>}
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

// ---------- Page shell ----------
export const ProfileShell: React.FC<{ school: any; theme: ProfileTheme; children: React.ReactNode }> = ({ school, theme, children }) => (
    <div className="min-h-screen" style={{ background: `linear-gradient(180deg, ${theme.soft} 0%, #f8fafc 320px)` }}>
        <header className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-3 flex items-center gap-3 sm:gap-4">
            <SchoolLogo src={school?.logo} name={school?.schoolName} className="w-16 h-16 sm:w-24 sm:h-24" />
            <div className="min-w-0">
                <p className="text-lg sm:text-xl font-bold text-gray-900 leading-tight">{school?.schoolName || 'YOUMED Académie Privée'}</p>
                <p className="mt-0.5 text-xs sm:text-sm text-gray-600">{[school?.address, school?.city].filter(Boolean).join(', ')}</p>
            </div>
        </header>
        <main className="max-w-6xl mx-auto px-4 sm:px-6 pb-10 space-y-5">{children}</main>
        <footer className="max-w-6xl mx-auto px-4 sm:px-6 pb-8 text-center text-xs text-gray-400">
            {school?.phone && <span>📞 {school.phone} · </span>}
            {school?.email && <span>✉️ {school.email} · </span>}
            Page personnelle — ne partagez ce lien qu&apos;avec la famille.
            <p className="mt-2 text-[11px] text-gray-300">{copyrightLine()} · Propulsé par <b className="font-semibold text-gray-400">{PLATFORM_NAME}</b></p>
        </footer>
    </div>
);

export const ProfileState: React.FC<{ loading: boolean; error: string }> = ({ loading, error }) => (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
        {loading
            ? <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
            : <div className="bg-white rounded-3xl shadow-sm p-8 text-center max-w-sm">
                <p className="text-4xl mb-3">🔒</p>
                <p className="font-bold text-gray-900 mb-1">Profil introuvable</p>
                <p className="text-sm text-gray-500">{error || 'Ce lien n’est plus valide. Demandez un nouveau lien à l’administration.'}</p>
            </div>}
    </div>
);
