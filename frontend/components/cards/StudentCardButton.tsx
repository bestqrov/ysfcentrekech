'use client';

import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import { CreditCard, Printer, X, Loader2 } from 'lucide-react';
import api from '@/lib/api';
import { useSchoolProfile } from '@/hooks/useSchoolProfile';
import { buildCardPreviewHtml, printCards, CardData } from '@/lib/printCards';
import PhotoPicker from './PhotoPicker';

interface Props { studentId: string; name: string; onPhotoChange?: () => void }

// "Carte" button: preview front/back, add the photo, print the card
export default function StudentCardButton({ studentId, name, onPhotoChange }: Props) {
    const { profile } = useSchoolProfile();
    const [open, setOpen] = useState(false);
    const [card, setCard] = useState<CardData | null>(null);
    const [html, setHtml] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const load = async () => {
        setError('');
        try {
            const res = await api.post('/cards', { ids: [studentId] });
            setCard(res.data?.data?.[0] || null);
        } catch (e: any) {
            setError(e?.response?.data?.message || 'Impossible de charger la carte');
        }
    };

    useEffect(() => { if (open) load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [open]);
    useEffect(() => { if (card) buildCardPreviewHtml(card, profile).then(setHtml); }, [card, profile]);

    const savePhoto = async (photo: string | null) => {
        if (!card) return;
        setSaving(true);
        try {
            await api.put(`/students/${studentId}`, { photo: photo || '' });
            setCard({ ...card, photo });
            onPhotoChange?.();
        } catch (e: any) {
            setError(e?.response?.data?.message || "Échec de l'enregistrement de la photo");
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <button type="button" onClick={() => setOpen(true)} title="Carte élève" className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-orange-600 hover:bg-orange-50 rounded-xl transition-all">
                <CreditCard size={18} />
            </button>
            {open && typeof document !== 'undefined' && createPortal(
                <div className="sheet fixed inset-0 bg-black/50 z-[80] flex items-center justify-center p-4" onClick={() => setOpen(false)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto p-5" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-bold text-gray-900">Carte de {name}</h3>
                            <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={22} /></button>
                        </div>
                        {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
                        {!card ? (
                            <div className="py-16 flex justify-center"><Loader2 className="animate-spin text-gray-400" /></div>
                        ) : (
                            <>
                                <iframe title="Carte" srcDoc={html} className="w-full rounded-xl border bg-gray-100" style={{ height: 390 }} />
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                                    <div className="flex items-center gap-3">
                                        <PhotoPicker value={card.photo} onChange={savePhoto} label="Photo de l'élève" />
                                        {saving && <Loader2 size={16} className="animate-spin text-gray-400" />}
                                    </div>
                                    <button onClick={() => printCards([card], profile)} className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold">
                                        <Printer size={18} /> Imprimer la carte
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            , document.body)}
        </>
    );
}
