'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ScanLine, Camera, CheckCircle2, AlertTriangle, XCircle, Info, Clock } from 'lucide-react';
import api from '@/lib/api';

interface ScanResult {
    student: { id: string; name: string; surname: string; photo?: string | null; schoolLevel?: string | null; parentPhone?: string | null };
    payStatus: 'PAID' | 'PARTIAL' | 'UNPAID';
    totalDue: number;
    unpaidMonths: string[];
    session: null | { group: string; subject: string; room?: string | null; teacher?: string | null; startTime: string; endTime: string };
    attendanceMarked: boolean;
    alerts: { level: 'danger' | 'warning' | 'info'; text: string }[];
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
    const cameraSupported = typeof window !== 'undefined' && 'BarcodeDetector' in window;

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
            const r: ScanResult = res.data.data;
            setResult(r);
            beep(STATUS[r.payStatus].tone);
            loadLog();
        } catch (e: any) {
            setResult(null);
            setError(e?.response?.status === 404 ? `Carte inconnue : ${value}` : (e?.response?.data?.message || 'Erreur de lecture'));
            beep([200, 160]);
        } finally {
            setBusy(false);
            setCode('');
            inputRef.current?.focus();
        }
    };

    // Optional: scan with the device camera (Chrome / Android support BarcodeDetector)
    useEffect(() => {
        if (!camera) return;
        let stream: MediaStream | null = null;
        let stop = false;
        let last = '';
        (async () => {
            try {
                stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
                if (!videoRef.current) return;
                videoRef.current.srcObject = stream;
                await videoRef.current.play();
                const detector = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
                const tick = async () => {
                    if (stop || !videoRef.current) return;
                    try {
                        const codes = await detector.detect(videoRef.current);
                        const v = codes?.[0]?.rawValue;
                        if (v && v !== last) { last = v; await submit(v); setTimeout(() => { last = ''; }, 3000); }
                    } catch { /* frame not ready */ }
                    setTimeout(tick, 350);
                };
                tick();
            } catch {
                setError("Caméra indisponible");
                setCamera(false);
            }
        })();
        return () => { stop = true; stream?.getTracks().forEach(t => t.stop()); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [camera]);

    const st = result ? STATUS[result.payStatus] : null;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Pointage des cartes</h1>
                    <p className="text-gray-500 text-sm">Scannez la carte : statut de paiement, cours du moment et présence enregistrée automatiquement.</p>
                </div>
                {cameraSupported && (
                    <button onClick={() => setCamera(c => !c)} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold ${camera ? 'bg-gray-800 text-white' : 'bg-white border text-gray-700'}`}>
                        <Camera size={18} /> {camera ? 'Arrêter la caméra' : 'Scanner avec la caméra'}
                    </button>
                )}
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

            {camera && <video ref={videoRef} className="w-full max-w-md rounded-2xl bg-black mx-auto" muted playsInline />}

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                <div className="xl:col-span-2">
                    {error && (
                        <div className="rounded-3xl bg-gray-900 text-white p-8 flex items-center gap-4">
                            <XCircle size={40} className="text-red-400" />
                            <div><p className="text-xl font-bold">{error}</p><p className="text-sm text-gray-300">Vérifiez la carte ou contactez l&apos;administration.</p></div>
                        </div>
                    )}

                    {!error && !result && (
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
                                    ) : <p className="text-sm text-gray-500">Aucun cours en ce moment.</p>}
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
        </div>
    );
}
