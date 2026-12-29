'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, CalendarDays, Camera, CheckCircle2, ClipboardList, Home, LayoutGrid, LogOut, MessageSquare, XCircle, Users, Clock, ScanLine, ExternalLink } from 'lucide-react';
import BottomNav, { BottomNavItem } from '@/components/mobile/BottomNav';
import useAuthStore from '@/store/useAuthStore';
import { copyrightLine, PLATFORM_EMAIL } from '@/lib/platform';
import api from '@/lib/api';
import { startQrScanner } from '@/lib/qrScanner';
import QrCameraView from '@/components/cards/QrCameraView';
import TeacherHome from '@/components/teacher/TeacherHome';
import TeacherCourses from '@/components/teacher/TeacherCourses';
import TeacherExams from '@/components/teacher/TeacherExams';
import TeacherRemarks from '@/components/teacher/TeacherRemarks';
import TeacherTimetable from '@/components/teacher/TeacherTimetable';
import TeacherStudents from '@/components/teacher/TeacherStudents';

// `perm`: section the admin must open for this teacher (none = always visible)
const TABS = [
    { id: 'home', label: '🏠 Accueil' },
    { id: 'presence', label: '✅ Présence', perm: 'presence' },
    { id: 'emploi', label: '🗓️ Emploi du temps' },
    { id: 'eleves', label: '👥 Mes élèves', perm: 'eleves' },
    { id: 'cours', label: '📚 Cours', perm: 'cours' },
    { id: 'controles', label: '📝 Contrôles', perm: 'controles' },
    { id: 'remarques', label: '💬 Remarques', perm: 'remarques' },
];
// Phones: the first tabs are buttons of the bottom bar, the others are under "Plus"
const PHONE_TABS: Record<string, { label: string; icon: any; main?: boolean }> = {
    home: { label: 'Accueil', icon: Home },
    emploi: { label: 'Emploi', icon: CalendarDays },
    presence: { label: 'Présence', icon: ScanLine, main: true },
    eleves: { label: 'Élèves', icon: Users },
};
const MORE_TABS: Record<string, { label: string; icon: any }> = {
    cours: { label: 'Cours', icon: BookOpen },
    controles: { label: 'Contrôles', icon: ClipboardList },
    remarques: { label: 'Remarques', icon: MessageSquare },
};
const tabAllowed = (space: { permissions?: string[] } | null, id: string) => {
    const t = TABS.find(x => x.id === id);
    return !!t && (!t.perm || (space?.permissions || []).includes(t.perm));
};

interface Student { id: string; name: string; surname: string; photo?: string | null; present: boolean | null }
interface Group { id: string; name: string; subject: string; room?: string | null; timeSlots: any[]; students: Student[] }
interface Space {
    permissions?: string[];
    teacher: { id: string; name: string; profileToken?: string | null };
    current: null | { groupId: string; group: string; subject: string; room?: string | null; startTime: string; endTime: string };
    groups: Group[];
}

const beep = (ok: boolean) => {
    try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.frequency.value = ok ? 1100 : 260; o.connect(g); g.connect(ctx.destination);
        g.gain.setValueAtTime(0.2, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
        o.start(); o.stop(ctx.currentTime + 0.26);
    } catch { /* ignore */ }
};

export default function TeacherSpacePage() {
    const [space, setSpace] = useState<Space | null>(null);
    const [error, setError] = useState('');
    const [camera, setCamera] = useState(false);
    const [code, setCode] = useState('');
    const [flash, setFlash] = useState<null | { ok: boolean; text: string; photo?: string | null }>(null);
    const [openGroup, setOpenGroup] = useState<string | null>(null);
    const [tab, setTab] = useState('home');
    const [more, setMore] = useState(false);
    const go = (id: string) => { setTab(id); setMore(false); window.scrollTo(0, 0); };
    const videoRef = useRef<HTMLVideoElement>(null);

    const load = useCallback(async () => {
        try {
            const res = await api.get('/teacher-space/me');
            setSpace(res.data.data);
            setError('');
        } catch (e: any) {
            setError(e?.response?.data?.error || e?.response?.data?.message || 'Impossible de charger votre espace');
        }
    }, []);

    // Refresh every minute while the page is on screen (not when the phone is locked / tab hidden)
    useEffect(() => {
        load();
        const t = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 60000);
        const onShow = () => { if (document.visibilityState === 'visible') load(); };
        document.addEventListener('visibilitychange', onShow);
        return () => { clearInterval(t); document.removeEventListener('visibilitychange', onShow); };
    }, [load]);

    // Update one student's presence on screen without reloading the whole space
    const setPresent = (groupId: string, studentId: string, present: boolean) =>
        setSpace(sp => sp && ({
            ...sp,
            groups: sp.groups.map(g => g.id !== groupId ? g : { ...g, students: g.students.map(st => st.id === studentId ? { ...st, present } : st) }),
        }));
    useEffect(() => { if (space?.current && !openGroup) setOpenGroup(space.current.groupId); }, [space, openGroup]);
    // Open a tab from the URL, e.g. /teacher?tab=eleves
    useEffect(() => { const t = new URLSearchParams(window.location.search).get('tab'); if (t && TABS.some(x => x.id === t)) setTab(t); }, []);
    // A tab the admin just closed (refresh every minute) falls back to the home tab
    useEffect(() => { if (space && !tabAllowed(space, tab)) setTab('home'); }, [space, tab]);

    const scan = async (raw: string) => {
        const value = raw.trim();
        if (!value) return;
        try {
            const r = (await api.post('/teacher-space/scan', { code: value })).data.data;
            const name = `${r.student.name} ${r.student.surname}`.trim();
            if (r.attendanceMarked) setFlash({ ok: true, text: `${name} — présent ✓`, photo: r.student.photo });
            else if (!r.inMyGroups) setFlash({ ok: false, text: `${name} n'est pas dans vos groupes`, photo: r.student.photo });
            else setFlash({
                ok: false,
                text: `${name} — pas de séance en cours` + (r.nextSession ? ` · prochaine : ${r.nextSession.day} ${r.nextSession.startTime} (${r.nextSession.subject})` : ''),
                photo: r.student.photo,
            });
            beep(!!r.attendanceMarked);
            const cur = space?.current;
            if (r.attendanceMarked && cur) setPresent(cur.groupId, r.student.id, true);
        } catch (e: any) {
            setFlash({ ok: false, text: e?.response?.status === 404 ? 'Carte inconnue' : 'Erreur de lecture' });
            beep(false);
        }
        setCode('');
        setTimeout(() => setFlash(null), 5000);
    };

    const scanRef = useRef(scan);
    scanRef.current = scan;
    useEffect(() => {
        if (!camera || !videoRef.current) return;
        let stop: (() => void) | null = null;
        startQrScanner(videoRef.current, c => scanRef.current(c))
            .then(s => { stop = s; })
            .catch(() => { setFlash({ ok: false, text: 'Caméra indisponible (autorisez la caméra)' }); setCamera(false); });
        return () => { stop?.(); };
    }, [camera]);

    const toggle = async (groupId: string, s: Student) => {
        try {
            await api.post('/teacher-space/mark', { groupId, studentId: s.id, present: !s.present });
            setPresent(groupId, s.id, !s.present);
        } catch (e: any) {
            alert(e?.response?.data?.error || "Impossible d'enregistrer");
        }
    };

    if (error) return <div className="rounded-2xl bg-red-50 text-red-700 p-5">{error}</div>;
    if (!space) return <div className="flex justify-center py-20"><div className="w-10 h-10 border-4 border-sky-200 border-t-sky-600 rounded-full animate-spin" /></div>;

    const current = space.current;
    const currentGroup = current ? space.groups.find(g => g.id === current.groupId) : null;
    const presentCount = currentGroup ? currentGroup.students.filter(s => s.present).length : 0;
    const visibleTabs = TABS.filter(t => tabAllowed(space, t.id));

    const bar: BottomNavItem[] = Object.entries(PHONE_TABS).filter(([id]) => tabAllowed(space, id))
        .map(([id, t]) => ({ id, ...t, active: !more && tab === id, onClick: () => go(id) }));
    bar.push({ id: 'more', label: 'Plus', icon: LayoutGrid, active: more || tab in MORE_TABS, onClick: () => setMore(true) });
    const moreRow = 'w-full flex items-center gap-3 px-3 min-h-[3.25rem] rounded-xl font-semibold text-gray-800 active:bg-gray-100';

    return (
        <div className="space-y-5 max-lg:-mt-5">
            <nav className="max-lg:hidden sticky top-16 z-10 -mx-4 px-4 py-2 bg-slate-50/95 backdrop-blur flex gap-2 overflow-x-auto">
                {visibleTabs.map(t => (
                    <button key={t.id} onClick={() => setTab(t.id)} className={`shrink-0 px-3.5 py-2 rounded-full text-sm font-semibold ${tab === t.id ? 'bg-sky-600 text-white shadow' : 'bg-white border text-gray-600'}`}>{t.label}</button>
                ))}
            </nav>

            {tab === 'home' && <TeacherHome space={space} onGo={go} allowed={(id: string) => visibleTabs.some(t => t.id === id)} />}
            {tab === 'emploi' && <TeacherTimetable space={space} />}
            {tab === 'eleves' && <TeacherStudents />}
            {tab === 'cours' && <TeacherCourses groups={space.groups} />}
            {tab === 'controles' && <TeacherExams groups={space.groups} />}
            {tab === 'remarques' && <TeacherRemarks groups={space.groups} />}

            {tab === 'presence' && <>
            {/* Current session */}
            <section className="rounded-3xl text-white p-5 shadow-lg" style={{ background: 'linear-gradient(120deg,#0ea5e9,#1e3a8a)' }}>
                <p className="text-sm opacity-90">Bonjour {space.teacher.name} 👋</p>
                {current ? (
                    <>
                        <h1 className="text-2xl font-black mt-1">{current.subject}</h1>
                        <p className="text-sm opacity-90">{current.group} · {current.startTime}–{current.endTime}{current.room ? ` · ${current.room}` : ''}</p>
                        <p className="mt-3 inline-flex items-center gap-2 bg-white/15 rounded-full px-3 py-1 text-sm font-semibold">
                            <Users size={16} /> {presentCount} / {currentGroup?.students.length || 0} présents
                        </p>
                    </>
                ) : (
                    <h1 className="text-xl font-bold mt-1">Pas de séance en cours</h1>
                )}
            </section>

            {/* Scan */}
            <section className="rounded-3xl bg-white shadow-sm border p-4 space-y-3">
                <div className="flex gap-2">
                    <button onClick={() => setCamera(c => !c)} className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl font-bold ${camera ? 'bg-gray-900 text-white' : 'bg-sky-600 text-white'}`}>
                        <Camera size={20} /> {camera ? 'Arrêter' : 'Scanner les cartes'}
                    </button>
                </div>
                {camera && <QrCameraView videoRef={videoRef} flash={flash ? (flash.ok ? 'ok' : 'error') : null} message={flash?.text} />}
                <form onSubmit={e => { e.preventDefault(); scan(code); }} className="flex items-center gap-2 border rounded-xl px-3">
                    <ScanLine size={18} className="text-gray-400" />
                    <input value={code} onChange={e => setCode(e.target.value)} placeholder="Ou saisir le code YM-XXXX-XXXX" className="flex-1 py-2.5 outline-none text-sm" autoComplete="off" />
                </form>
                {flash && (
                    <div className={`flex items-center gap-3 rounded-2xl p-3 font-semibold ${flash.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>
                        {flash.photo ? <img src={flash.photo} alt="" className="w-10 h-10 rounded-full object-cover" /> : (flash.ok ? <CheckCircle2 /> : <XCircle />)}
                        {flash.text}
                    </div>
                )}
            </section>

            {/* Groups and students */}
            <section className="space-y-3">
                <h2 className="font-bold text-gray-900">Mes groupes</h2>
                {space.groups.length === 0 && <p className="text-sm text-gray-500">Aucun groupe ne vous est attribué.</p>}
                {space.groups.map(g => {
                    const isCurrent = current?.groupId === g.id;
                    return (
                        <div key={g.id} className={`rounded-2xl bg-white border ${isCurrent ? 'border-sky-300 ring-2 ring-sky-100' : ''}`}>
                            <button onClick={() => setOpenGroup(openGroup === g.id ? null : g.id)} className="w-full text-left p-4 flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                    <p className="font-bold text-gray-900 truncate">{g.subject} {isCurrent && <span className="ml-1 text-xs font-semibold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-full">en cours</span>}</p>
                                    <p className="text-xs text-gray-500 truncate">{g.name} · {g.students.length} élève(s){g.room ? ` · ${g.room}` : ''}</p>
                                    {g.timeSlots?.length > 0 && (
                                        <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1"><Clock size={12} />{g.timeSlots.map((t: any) => `${t.day.slice(0, 3)} ${t.startTime}`).join(' · ')}</p>
                                    )}
                                </div>
                                <span className="text-gray-400 text-sm">{openGroup === g.id ? '▲' : '▼'}</span>
                            </button>
                            {openGroup === g.id && (
                                <div className="border-t divide-y">
                                    {g.students.map(s => (
                                        <div key={s.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                                            <div className="flex items-center gap-3 min-w-0">
                                                {s.photo ? <img src={s.photo} alt="" className="w-9 h-9 rounded-full object-cover" /> : <div className="w-9 h-9 rounded-full bg-sky-100 text-sky-700 font-bold flex items-center justify-center">{s.name.charAt(0)}</div>}
                                                <span className="text-sm font-medium text-gray-800 truncate">{s.name} {s.surname}</span>
                                            </div>
                                            {isCurrent ? (
                                                <button onClick={() => toggle(g.id, s)} className={`px-3 py-1.5 rounded-xl text-sm font-bold ${s.present ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                                                    {s.present ? 'Présent ✓' : 'Absent'}
                                                </button>
                                            ) : null}
                                        </div>
                                    ))}
                                    {g.students.length === 0 && <p className="px-4 py-3 text-sm text-gray-500">Aucun élève dans ce groupe.</p>}
                                </div>
                            )}
                        </div>
                    );
                })}
            </section>

            </>}

            {space.teacher.profileToken && (
                <a href={`/profil/prof?t=${encodeURIComponent(space.teacher.profileToken)}`} className="flex items-center justify-center gap-2 text-sm font-semibold text-sky-700 py-2">
                    <ExternalLink size={16} /> Mon emploi du temps complet
                </a>
            )}

            <BottomNav items={bar} className="!mt-0 fixed inset-x-0 bottom-0" />
            {more && (
                <div className="sheet lg:hidden !mt-0 fixed inset-0 z-50 flex items-end justify-center bg-black/50" onClick={() => setMore(false)}>
                    <div role="dialog" aria-label="Plus" className="bg-white rounded-t-2xl w-full p-3" onClick={e => e.stopPropagation()}>
                        {Object.entries(MORE_TABS).filter(([id]) => tabAllowed(space, id)).map(([id, { label, icon: Icon }]) => (
                            <button key={id} type="button" onClick={() => go(id)} className={moreRow}><Icon size={21} className="text-blue-600" /> {label}</button>
                        ))}
                        <button type="button" onClick={() => useAuthStore.getState().logout()} className={`${moreRow} !text-red-600`}><LogOut size={21} /> Déconnexion</button>
                        <p className="py-3 text-center text-[11px] text-gray-500">{copyrightLine()}<br /><a href={`mailto:${PLATFORM_EMAIL}`}>{PLATFORM_EMAIL}</a></p>
                    </div>
                </div>
            )}
        </div>
    );
}
