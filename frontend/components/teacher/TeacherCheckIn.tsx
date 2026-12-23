'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, LogIn, X, Clock } from 'lucide-react';
import api from '@/lib/api';
import { startQrScanner } from '@/lib/qrScanner';
import QrCameraView from '@/components/cards/QrCameraView';
import { errMsg, monthLabel } from './types';

const STATUS: Record<string, { label: string; cls: string }> = {
    PRESENT: { label: 'Présent', cls: 'bg-green-100 text-green-700' },
    LATE: { label: 'Retard', cls: 'bg-amber-100 text-amber-800' },
    ABSENT: { label: 'Absent', cls: 'bg-red-100 text-red-700' },
};

// Home tab: "Je suis arrivé" (scan the QR shown at reception) + my month
export default function TeacherCheckIn() {
    const [scanning, setScanning] = useState(false);
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
    const [mine, setMine] = useState<any>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const busy = useRef(false);

    const loadMine = () => api.get('/teacher-space/my-attendance').then(r => setMine(r.data.data)).catch(() => { });
    useEffect(() => { loadMine(); }, []);

    const send = async (code: string) => {
        if (busy.current) return;
        busy.current = true;
        try {
            const r = (await api.post('/teacher-space/check-in', { code })).data.data;
            if (!r.recorded) setMsg({ ok: false, text: r.next ? `Aucune séance maintenant. Prochaine : ${r.next.subject} à ${r.next.startTime}` : "Aucune séance prévue maintenant." });
            else setMsg({ ok: true, text: `${r.already ? 'Déjà pointé' : 'Arrivée enregistrée'} · ${r.session.subject} ${r.session.startTime}${r.lateMinutes > 5 ? ` · retard ${r.lateMinutes} min` : " · à l'heure"}` });
            setScanning(false);
            loadMine();
        } catch (e: any) {
            setMsg({ ok: false, text: errMsg(e, 'Échec du pointage') });
        } finally {
            setTimeout(() => { busy.current = false; }, 1500);
        }
    };
    const sendRef = useRef(send);
    sendRef.current = send;

    useEffect(() => {
        if (!scanning || !videoRef.current) return;
        let stop: (() => void) | null = null;
        startQrScanner(videoRef.current, c => sendRef.current(c))
            .then(s => { stop = s; })
            .catch(() => { setMsg({ ok: false, text: 'Caméra indisponible (autorisez la caméra)' }); setScanning(false); });
        return () => { stop?.(); };
    }, [scanning]);

    const hours = mine ? `${Math.floor(mine.minutesTaught / 60)}h${String(mine.minutesTaught % 60).padStart(2, '0')}` : '—';
    const recent = (mine?.sessions || []).slice(-5).reverse();

    return (
        <section className="rounded-3xl bg-white border p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
                <p className="font-bold text-gray-900 flex items-center gap-2"><Clock size={18} className="text-sky-600" /> Ma présence{mine ? ` · ${monthLabel(new Date().toISOString().slice(0, 7))}` : ''}</p>
                <button onClick={() => { setMsg(null); setScanning(v => !v); }} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold ${scanning ? 'bg-gray-900 text-white' : 'bg-sky-600 text-white'}`}>
                    {scanning ? <><X size={16} /> Fermer</> : <><LogIn size={16} /> Je suis arrivé</>}
                </button>
            </div>
            {scanning && (
                <div className="space-y-2">
                    <QrCameraView videoRef={videoRef} />
                    <p className="text-xs text-gray-500 text-center">Scannez le QR affiché à la réception (Pointage › QR professeurs)</p>
                </div>
            )}
            {msg && <p className={`flex items-center gap-2 rounded-2xl p-3 text-sm font-semibold ${msg.ok ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-800'}`}>{msg.ok && <CheckCircle2 size={18} />}{msg.text}</p>}
            {mine && (
                <>
                    <div className="grid grid-cols-4 gap-2 text-center">
                        <div className="rounded-2xl bg-gray-50 p-2"><p className="text-lg font-black">{mine.attended}/{mine.scheduled}</p><p className="text-[11px] text-gray-500 font-semibold">Séances</p></div>
                        <div className={`rounded-2xl p-2 ${mine.late ? 'bg-amber-50' : 'bg-gray-50'}`}><p className="text-lg font-black">{mine.late}</p><p className="text-[11px] text-gray-500 font-semibold">Retards</p></div>
                        <div className={`rounded-2xl p-2 ${mine.absent ? 'bg-red-50' : 'bg-gray-50'}`}><p className="text-lg font-black">{mine.absent}</p><p className="text-[11px] text-gray-500 font-semibold">Absences</p></div>
                        <div className="rounded-2xl bg-gray-50 p-2"><p className="text-lg font-black">{hours}</p><p className="text-[11px] text-gray-500 font-semibold">Heures</p></div>
                    </div>
                    {recent.length > 0 && (
                        <div className="divide-y">
                            {recent.map((x: any, i: number) => (
                                <div key={i} className="py-2 flex items-center justify-between text-sm">
                                    <span className="text-gray-700">{new Date(x.date).toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: 'short' })} · {x.startTime} · {x.subject}</span>
                                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STATUS[x.status]?.cls || 'bg-gray-100 text-gray-600'}`}>{STATUS[x.status]?.label || x.status}{x.status === 'LATE' ? ` ${x.lateMinutes} min` : ''}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </>
            )}
        </section>
    );
}
