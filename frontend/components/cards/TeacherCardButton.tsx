'use client';

import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import { CreditCard, Printer, X, Loader2 } from 'lucide-react';
import api from '@/lib/api';
import { useSchoolProfile, SchoolProfile } from '@/hooks/useSchoolProfile';
import { buildTeacherCardPreviewHtml, printTeacherCards, TeacherCardData, TeacherCardSchool } from '@/lib/printCards';
import PhotoPicker from './PhotoPicker';

// School info for teacher cards: contact details, director, theme colour
export const teacherCardSchool = (profile: SchoolProfile): TeacherCardSchool => ({
    ...profile,
    director: profile.director,
    accent: profile.theme?.primary || '#2563eb',
});

// "Carte" button on a teacher: preview front/back, set the photo, print
export default function TeacherCardButton({ teacherId, name, onPhotoChange }: { teacherId: string; name: string; onPhotoChange?: () => void }) {
    const { profile } = useSchoolProfile();
    const [open, setOpen] = useState(false);
    const [card, setCard] = useState<TeacherCardData | null>(null);
    const [html, setHtml] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!open) return;
        setError('');
        api.post('/cards/teachers', { ids: [teacherId] })
            .then(res => setCard(res.data?.data?.[0] || null))
            .catch(e => setError(e?.response?.data?.message || 'Impossible de charger la carte'));
    }, [open, teacherId]);
    useEffect(() => { if (card) buildTeacherCardPreviewHtml(card, teacherCardSchool(profile)).then(setHtml); }, [card, profile]);

    const savePhoto = async (photo: string | null) => {
        if (!card) return;
        setSaving(true);
        try {
            await api.put(`/teachers/${teacherId}`, { photo: photo || '' });
            setCard({ ...card, photo });
            onPhotoChange?.();
        } catch (e: any) {
            setError(e?.response?.data?.message || "Échec de l'enregistrement de la photo");
        } finally { setSaving(false); }
    };

    return (
        <>
            <button type="button" onClick={() => setOpen(true)} title="Carte professeur" className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg"><CreditCard size={16} /></button>
            {open && typeof document !== 'undefined' && createPortal(
                <div className="sheet fixed inset-0 bg-black/50 z-[80] flex items-center justify-center p-4" onClick={() => setOpen(false)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto p-5" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-bold text-gray-900">Carte de {name}</h3>
                            <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={22} /></button>
                        </div>
                        <p className="text-sm text-gray-500 mb-3">À scanner à la réception (Pointage) à chaque arrivée : la présence du professeur à sa séance est enregistrée.</p>
                        {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
                        {!card ? (
                            <div className="py-16 flex justify-center"><Loader2 className="animate-spin text-gray-400" /></div>
                        ) : (
                            <>
                                <iframe title="Carte" srcDoc={html} className="w-full rounded-xl border bg-gray-100" style={{ height: 390 }} />
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                                    <div className="flex items-center gap-3">
                                        <PhotoPicker value={card.photo} onChange={savePhoto} label="Photo du professeur" />
                                        {saving && <Loader2 size={16} className="animate-spin text-gray-400" />}
                                    </div>
                                    <button onClick={() => printTeacherCards([card], teacherCardSchool(profile))} className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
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
