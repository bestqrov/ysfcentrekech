'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X } from 'lucide-react';
import api from '@/lib/api';

// Full-screen QR for the reception screen: teachers scan it from their space
// ("Je suis arrivé"). It changes every 30 seconds, so a photo of it is useless.
export default function TeacherQrDisplay({ onClose }: { onClose: () => void }) {
    const [img, setImg] = useState('');
    const [left, setLeft] = useState(30);
    const [error, setError] = useState('');

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>;
        let tick: ReturnType<typeof setInterval>;
        const load = async () => {
            try {
                const { code, expiresIn } = (await api.get('/teacher-attendance/qr')).data.data;
                setImg(await QRCode.toDataURL(code, { margin: 1, width: 520, errorCorrectionLevel: 'M' }));
                setError('');
                setLeft(expiresIn);
                timer = setTimeout(load, expiresIn * 1000 + 200);
            } catch (e: any) {
                setError(e?.response?.data?.error || 'Impossible de générer le QR');
                timer = setTimeout(load, 5000);
            }
        };
        load();
        tick = setInterval(() => setLeft(l => Math.max(0, l - 1)), 1000);
        return () => { clearTimeout(timer); clearInterval(tick); };
    }, []);

    return (
        <div className="fixed inset-0 z-[90] bg-slate-900 flex flex-col items-center justify-center p-6 text-white">
            <button onClick={onClose} className="absolute top-5 right-5 p-2 rounded-xl bg-white/10 hover:bg-white/20"><X size={24} /></button>
            <p className="text-3xl font-black mb-2 text-center">Professeurs : pointez votre arrivée</p>
            <p className="text-slate-300 mb-6 text-center">Espace professeur › <b>Je suis arrivé</b> › scannez ce code</p>
            <div className="bg-white rounded-3xl p-5 shadow-2xl">
                {img ? <img src={img} alt="QR professeurs" className="w-[min(70vw,60vh)] h-[min(70vw,60vh)]" /> : <div className="w-[min(70vw,60vh)] h-[min(70vw,60vh)]" />}
            </div>
            {error ? <p className="mt-5 text-red-300">{error}</p> : <p className="mt-5 text-slate-300">Nouveau code dans <b className="text-white">{left}s</b></p>}
        </div>
    );
}
