'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ScanLine, Camera, CheckCircle2, AlertTriangle, XCircle, Info, Clock, QrCode, UserCheck } from 'lucide-react';
import api from '@/lib/api';
import { startQrScanner } from '@/lib/qrScanner';
import QrCameraView from './QrCameraView';
import TeacherQrDisplay from './TeacherQrDisplay';

interface ScanResult {
    student: { id: string; name: string; surname: string; photo?: string | null; schoolLevel?: string | null; parentPhone?: string | null };
    payStatus: 'PAID' | 'PARTIAL' | 'UNPAID';
    totalDue: number;
    unpaidMonths: string[];
    session: null | { group: string; subject: string; room?: string | null; teacher?: string | null; startTime: string; endTime: string };
    nextSession?: null | { group: string; subject: string; day: string; startTime: string; endTime: string };
    attendanceMarked: boolean;
    alerts: { level: 'danger' | 'warning' | 'info'; text: string }[];
}

// Teacher card scanned (YP-…): his check-in for the session starting now
interface TeacherScan {
    kind: 'TEACHER';
    teacher: { id: string; name: string; photo?: string | null };
    recorded: boolean;
    already?: boolean;
    lateMinutes?: number;
    checkInAt?: string;
    session: null | { group: string; subject: string; room?: string | null; startTime: string; endTime: string };
    next: null | { group: string; subject: string; startTime: string; endTime: string };
}

interface LogRow { id: string; at: string; student: string; payStatus: string; attendance: boolean; source: string; by?: string }

const STATUS = {
    PAID: { label: 'À JOUR', bg: 'from-emerald-500 to-green-600', ring: 'ring-emerald-200', icon: CheckCircle2, tone: [880, 1320] },
    PARTIAL: { label: 'PAIEMENT PARTIEL', bg: 'from-amber-400 to-orange-500', ring: 'ring-amber-200', icon: AlertTriangle, tone: [660, 660] },
    UNPAID: { label: 'NON PAYÉ', bg: 'from-red-500 to-rose-600', ring: 'ring-red-200', icon: XCircle, tone: [330, 220] },
} as const;

const monthLabel = (m: string) => {
    const [y, mo] = m.split('-').map(Number);
    return new Date(y, (mo || 1) - 1, 1).toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });
};

// Short beep(s) so the receptionist hears the result without looking
const beep = (freqs: readonly number[]) => {
    try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        freqs.forEach((f, i) => {
            const o = ctx.createOscillator(); const g = ctx.createGain();
            o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
            const t = ctx.currentTime + i * 0.18;
            g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
            o.start(t); o.stop(t + 0.17);
        });
    } catch { /* no audio */ }
};

export default function PointageStation() {
    const inputRef = useRef<HTMLInputElement>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const [code, setCode] = useState('');
    const [result, setResult] = useState<ScanResult | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [log, setLog] = useState<LogRow[]>([]);
    const [camera, setCamera] = useState(false);
    const [teacherScan, setTeacherScan] = useState<TeacherScan | null>(null);
    const [showTeacherQr, setShowTeacherQr] = useState(false);
    const [scanFlash, setScanFlash] = useState<null | { kind: 'ok' | 'warn' | 'error'; text: string }>(null);
    const flashTimer = useRef<ReturnType<typeof setTimeout>>();
    const showFlash = (kind: 'ok' | 'warn' | 'error', text: string) => {
        setScanFlash({ kind, text });
        clearTimeout(flashTimer.current);
        flashTimer.current = setTimeout(() => setScanFlash(null), 3000);
    };
    const cameraSupported = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

    const loadLog = useCallback(() => {
        api.get('/cards/scans/today').then(r => setLog(r.data?.data || [])).catch(() => { });
    }, []);

    useEffect(() => { loadLog(); inputRef.current?.focus(); }, [loadLog]);

    // Keep the scan field focused (the USB reader types into it), unless the user types elsewhere
    useEffect(() => {
        const t = setInterval(() => {
            const a = document.activeElement as HTMLElement | null;
            if (!a || a === document.body) inputRef.current?.focus();
        }, 800);
        return () => clearInterval(t);
    }, []);

    const submit = async (raw: string) => {
        const value = raw.trim();
        if (!value || busy) return;
        setBusy(true);
        setError('');
        try {
            const res = await api.post('/cards/scan', { code: value });
            if (res.data.data?.kind === 'TEACHER') {
                const t: TeacherScan = res.data.data;
                setTeacherScan(t); setResult(null);
                const late = (t.lateMinutes || 0) > 5;
                showFlash(!t.recorded ? 'error' : late ? 'warn' : 'ok',
                    !t.recorded ? `${t.teacher.name} · aucune séance maintenant` : `${t.teacher.name} · ${late ? `retard ${t.lateMinutes} min` : "à l'heure"}`);
                beep(t.recorded ? (late ? [660, 660] : [880, 1320]) : [330, 220]);
                return;
            }
            const r: ScanResult = res.data.data;
            setTeacherScan(null);
            setResult(r);
            // Summary on the camera frame itself (on a phone the full result is below the camera)
            const who = `${r.student.name} ${r.student.surname}`.trim();
            showFlash(
                r.payStatus === 'PAID' ? 'ok' : r.payStatus === 'PARTIAL' ? 'warn' : 'error',
                `${who} · ${STATUS[r.payStatus].label}${r.totalDue > 0 ? ` · ${r.totalDue} DH` : ''}`,
            );
            beep(STATUS[r.payStatus].tone);
            loadLog();
        } catch (e: any) {
            setResult(null); setTeacherScan(null);
            showFlash('error', e?.response?.status === 404 ? 'Carte inconnue' : 'Erreur de lecture');
            setError(e?.response?.status === 404 ? `Carte inconnue : ${value}` : (e?.response?.data?.message || 'Erreur de lecture'));
            beep([200, 160]);
        } finally {
            setBusy(false);
            setCode('');
            inputRef.current?.focus();
        }
    };

    // Optional: scan with the device camera (works on Chrome/Android and iPhone)
    const submitRef = useRef(submit);
    submitRef.current = submit;
    useEffect(() => {
        if (!camera || !videoRef.current) return;
        let stop: (() => void) | null = null;
        startQrScanner(videoRef.current, code => submitRef.current(code))
            .then(s => { stop = s; })
            .catch(() => { setError('Caméra indisponible'); setCamera(false); });
        return () => { stop?.(); };
    }, [camera]);

    const st = result ? STATUS[result.payStatus] : null;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Pointage des cartes</h1>
                    <p className="text-gray-500 text-sm">Scannez la carte : statut de paiement, cours du moment et présence enregistrée automatiquement.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                <button onClick={() => setShowTeacherQr(true)} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-white border text-gray-700" title="QR à scanner par les professeurs à leur arrivée">
                    <QrCode size={18} /> QR professeurs
                </button>
                {cameraSupported && (
                    <button onClick={() => setCamera(c => !c)} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold ${camera ? 'bg-gray-800 text-white' : 'bg-white border text-gray-700'}`}>
                        <Camera size={18} /> {camera ? 'Arrêter la caméra' : 'Scanner avec la caméra'}
                    </button>
                )}
                </div>
            </div>

            <form onSubmit={e => { e.preventDefault(); submit(code); }} className="flex items-center gap-3 bg-white dark:bg-gray-800 rounded-2xl border-2 border-dashed border-orange-300 p-4">
                <ScanLine className="text-orange-500 shrink-0" size={28} />
                <input
                    ref={inputRef}
                    value={code}
                    onChange={e => setCode(e.target.value)}
                    placeholder="Prêt à scanner… (lecteur QR) ou saisissez le code YM-XXXX-XXXX puis Entrée"
                    className="flex-1 bg-transparent text-lg font-semibold outline-none placeholder:text-gray-400 placeholder:font-normal dark:text-white"
                    autoComplete="off"
                    spellCheck={false}
                />
                {busy && <div className="w-6 h-6 border-4 border-orange-200 border-t-orange-500 rounded-full animate-spin" />}
            </form>

            {camera && <QrCameraView videoRef={videoRef} flash={scanFlash?.kind} message={scanFlash?.text} className="max-w-md mx-auto" />}

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                <div className="xl:col-span-2">
                    {error && (
                        <div className="rounded-3xl bg-gray-900 text-white p-8 flex items-center gap-4">
                            <XCircle size={40} className="text-red-400" />
                            <div><p className="text-xl font-bold">{error}</p><p className="text-sm text-gray-300">Vérifiez la carte ou contactez l&apos;administration.</p></div>
                        </div>
                    )}

                    {teacherScan && !error && (
                        <div className="rounded-3xl overflow-hidden shadow-lg bg-white dark:bg-gray-800">
                            <div className={`p-6 flex items-center gap-5 text-white bg-gradient-to-r ${!teacherScan.recorded ? 'from-slate-500 to-slate-700' : (teacherScan.lateMinutes || 0) > 5 ? 'from-amber-400 to-orange-500' : 'from-emerald-500 to-green-600'}`}>
                                {teacherScan.teacher.photo
                                    ? <img src={teacherScan.teacher.photo} alt="" className="w-24 h-24 rounded-2xl object-cover ring-4 ring-white/40" />
                                    : <div className="w-24 h-24 rounded-2xl bg-white/20 flex items-center justify-center text-4xl font-black ring-4 ring-white/40">{teacherScan.teacher.name.charAt(0)}</div>}
                                <div className="min-w-0 flex-1">
                                    <p className="text-xs font-bold uppercase tracking-wider opacity-90 flex items-center gap-1.5"><UserCheck size={14} /> Professeur</p>
                                    <p className="text-2xl font-black truncate">{teacherScan.teacher.name}</p>
                                    <p className="text-lg font-extrabold">
                                        {!teacherScan.recorded ? 'Aucune séance maintenant'
                                            : (teacherScan.lateMinutes || 0) > 5 ? `En retard de ${teacherScan.lateMinutes} min` : "À l'heure"}
                                    </p>
                                    {teacherScan.recorded && teacherScan.checkInAt && (
                                        <p className="text-sm opacity-95">Arrivée enregistrée à {new Date(teacherScan.checkInAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}{teacherScan.already ? ' (déjà pointé)' : ''}</p>
                                    )}
                                </div>
                            </div>
                            <div className="p-6">
                                {teacherScan.session ? (
                                    <div className="rounded-2xl bg-blue-50 p-4">
                                        <p className="font-bold text-gray-900">{teacherScan.session.subject} · {teacherScan.session.group}</p>
                                        <p className="text-sm text-gray-600">{teacherScan.session.startTime}–{teacherScan.session.endTime}{teacherScan.session.room ? ` · ${teacherScan.session.room}` : ''}</p>
                                    </div>
                                ) : (
                                    <p className="text-sm text-gray-600">{teacherScan.next ? `Prochaine séance aujourd'hui : ${teacherScan.next.subject} à ${teacherScan.next.startTime}` : "Pas d'autre séance aujourd'hui."}</p>
                                )}
                            </div>
                        </div>
                    )}

                    {!error && !result && !teacherScan && (
                        <div className="rounded-3xl bg-white dark:bg-gray-800 border p-12 text-center text-gray-400">
                            <ScanLine size={56} className="mx-auto mb-3 text-gray-300" />
                            En attente d&apos;une carte…
                        </div>
                    )}

                    {result && st && (
                        <div className="rounded-3xl overflow-hidden shadow-lg bg-white dark:bg-gray-800">
                            <div className={`bg-gradient-to-r ${st.bg} text-white p-6 flex items-center gap-5`}>
                                {result.student.photo
                                    ? <img src={result.student.photo} alt="" className={`w-24 h-24 rounded-2xl object-cover ring-4 ${st.ring}`} />
                                    : <div className={`w-24 h-24 rounded-2xl bg-white/20 flex items-center justify-center text-4xl font-black ring-4 ${st.ring}`}>{result.student.name.charAt(0)}</div>}
                                <div className="min-w-0 flex-1">
                                    <p className="text-2xl font-black truncate">{result.student.name} {result.student.surname}</p>
                                    <div className="flex items-center gap-2 mt-1 text-lg font-extrabold">
                                        <st.icon size={24} /> {st.label}
                                    </div>
                                    {result.totalDue > 0 && <p className="text-sm font-semibold opacity-95">Reste à payer : {result.totalDue} DH</p>}
                                </div>
                            </div>
                            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
                                <div>
                                    <p className="text-xs font-bold text-gray-400 uppercase mb-2">Cours du moment</p>
                                    {result.session ? (
                                        <div className="rounded-2xl bg-blue-50 p-4">
                                            <p className="font-bold text-gray-900">{result.session.subject}</p>
                                            <p className="text-sm text-gray-600">{result.session.startTime}–{result.session.endTime}{result.session.room ? ` · ${result.session.room}` : ''}{result.session.teacher ? ` · ${result.session.teacher}` : ''}</p>
                                            {result.attendanceMarked && <p className="mt-2 text-sm font-semibold text-green-700 flex items-center gap-1"><CheckCircle2 size={16} /> Présence enregistrée</p>}
                                        </div>
                                    ) : (
                                        <div>
                                            <p className="text-sm text-gray-500">Aucun cours en ce moment.</p>
                                            {result.nextSession && (
                                                <p className="mt-1 text-sm text-gray-700"><span className="font-semibold">Prochain cours :</span> {result.nextSession.subject} — {result.nextSession.day} {result.nextSession.startTime}–{result.nextSession.endTime}</p>
                                            )}
                                        </div>
                                    )}
                                    {result.unpaidMonths.length > 0 && (
                                        <div className="mt-4">
                                            <p className="text-xs font-bold text-gray-400 uppercase mb-2">Mois non réglés</p>
                                            <div className="flex flex-wrap gap-1.5">
                                                {result.unpaidMonths.map(m => <span key={m} className="text-xs font-semibold px-2.5 py-1 rounded-full bg-red-100 text-red-700 capitalize">{monthLabel(m)}</span>)}
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-gray-400 uppercase mb-2">Alertes</p>
                                    {result.alerts.length === 0 ? <p className="text-sm text-green-700 font-semibold">Aucune alerte</p> : (
                                        <ul className="space-y-2">
                                            {result.alerts.map((a, i) => (
                                                <li key={i} className={`flex items-start gap-2 text-sm rounded-xl px-3 py-2 ${a.level === 'danger' ? 'bg-red-50 text-red-700' : a.level === 'warning' ? 'bg-amber-50 text-amber-800' : 'bg-gray-50 text-gray-600'}`}>
                                                    {a.level === 'info' ? <Info size={16} className="mt-0.5 shrink-0" /> : <AlertTriangle size={16} className="mt-0.5 shrink-0" />}{a.text}
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="rounded-3xl bg-white dark:bg-gray-800 border p-5">
                    <p className="font-bold text-gray-900 dark:text-white mb-3 flex items-center gap-2"><Clock size={18} /> Scans d&apos;aujourd&apos;hui ({log.length})</p>
                    <div className="space-y-1.5 max-h-[520px] overflow-y-auto">
                        {log.length === 0 && <p className="text-sm text-gray-400">Aucun scan pour le moment.</p>}
                        {log.map(l => (
                            <div key={l.id} className="flex items-center justify-between gap-2 text-sm py-1.5 border-b border-gray-50">
                                <span className="truncate text-gray-800 dark:text-gray-200">
                                    <span className="text-gray-400 mr-2">{new Date(l.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>
                                    {l.student}{l.source === 'CLASS' ? ' · classe' : ''}
                                </span>
                                <span className="flex items-center gap-1 shrink-0">
                                    {l.attendance && <CheckCircle2 size={14} className="text-blue-500" />}
                                    <span className={`w-2.5 h-2.5 rounded-full ${l.payStatus === 'PAID' ? 'bg-green-500' : l.payStatus === 'PARTIAL' ? 'bg-amber-500' : 'bg-red-500'}`} />
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
            {showTeacherQr && <TeacherQrDisplay onClose={() => setShowTeacherQr(false)} />}
        </div>
    );
}
