'use client';

import { createPortal } from 'react-dom';
import { useState } from 'react';
import { Link2, Copy, ExternalLink, RefreshCw, X, Check } from 'lucide-react';
import api from '@/lib/api';

interface Props {
    kind: 'student' | 'teacher';
    id: string;
    name: string;
    phone?: string | null;   // parent phone (student) or teacher phone, for WhatsApp
    compact?: boolean;       // icon-only button
}

// Moroccan numbers: 06XXXXXXXX / 07XXXXXXXX -> 2126XXXXXXXX for wa.me
const waNumber = (phone?: string | null) => {
    const d = String(phone || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.startsWith('212')) return d;
    if (d.startsWith('0')) return '212' + d.slice(1);
    return d;
};

export const profileUrl = (kind: 'student' | 'teacher', token: string) =>
    `${typeof window !== 'undefined' ? window.location.origin : ''}/profil/${kind === 'student' ? 'eleve' : 'prof'}?t=${encodeURIComponent(token)}`;

export default function ShareProfileButton({ kind, id, name, phone, compact }: Props) {
    const [open, setOpen] = useState(false);
    const [url, setUrl] = useState('');
    const [loading, setLoading] = useState(false);
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState('');

    const load = async (regenerate = false) => {
        setLoading(true);
        setError('');
        try {
            const res = await api.post(`/profile-links/${kind}/${id}`, { regenerate });
            setUrl(profileUrl(kind, res.data.data.token));
        } catch (e: any) {
            setError(e?.response?.data?.message || 'Impossible de générer le lien');
        } finally {
            setLoading(false);
        }
    };

    const openModal = () => { setOpen(true); setCopied(false); load(false); };

    const copy = async () => {
        try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); }
        catch { window.prompt('Copiez le lien :', url); }
    };

    const regenerate = () => {
        if (confirm("Générer un nouveau lien ? L'ancien lien ne fonctionnera plus.")) load(true);
    };

    const message = kind === 'student'
        ? `Bonjour, voici l'espace de suivi de ${name} (emploi du temps, présence, paiements) : ${url}`
        : `Bonjour ${name}, voici votre espace professeur (emploi du temps et groupes) : ${url}`;
    const wa = waNumber(phone);

    return (
        <>
            <button
                type="button"
                onClick={openModal}
                title="Profil / lien de suivi"
                className={compact
                    ? 'p-2 text-violet-600 hover:bg-violet-50 rounded-lg transition-colors'
                    : 'flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 rounded-lg'}
            >
                <Link2 size={16} />{!compact && 'Profil'}
            </button>

            {open && typeof document !== 'undefined' && createPortal(
                <div className="fixed inset-0 bg-black/50 z-[80] flex items-center justify-center p-4" onClick={() => setOpen(false)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-5" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="text-lg font-bold text-gray-900">Profil de {name}</h3>
                            <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
                        </div>
                        <p className="text-sm text-gray-500 mb-3">
                            {kind === 'student'
                                ? 'Lien personnel pour l’élève et ses parents : emploi du temps, présence, paiements et rappels.'
                                : 'Lien personnel du professeur : emploi du temps, groupes et élèves.'}
                        </p>
                        {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
                        <div className="flex items-center gap-2 p-2.5 bg-gray-50 border rounded-xl mb-4">
                            <input readOnly value={loading ? 'Génération…' : url} className="flex-1 bg-transparent text-sm text-gray-700 outline-none min-w-0" onFocus={e => e.target.select()} />
                            <button onClick={copy} disabled={!url || loading} className="p-2 rounded-lg hover:bg-gray-200 text-gray-600" title="Copier">
                                {copied ? <Check size={16} className="text-green-600" /> : <Copy size={16} />}
                            </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <a href={url || undefined} target="_blank" rel="noopener noreferrer"
                                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border font-semibold text-sm ${url ? 'text-gray-700 hover:bg-gray-50' : 'pointer-events-none opacity-50'}`}>
                                <ExternalLink size={16} /> Ouvrir
                            </a>
                            <a href={url ? `https://wa.me/${wa}?text=${encodeURIComponent(message)}` : undefined} target="_blank" rel="noopener noreferrer"
                                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl font-semibold text-sm text-white bg-green-600 hover:bg-green-700 ${url ? '' : 'pointer-events-none opacity-50'}`}>
                                💬 WhatsApp{wa ? '' : ' (choisir)'}
                            </a>
                        </div>
                        <button onClick={regenerate} disabled={loading} className="mt-3 w-full flex items-center justify-center gap-2 text-xs text-gray-500 hover:text-gray-700">
                            <RefreshCw size={12} /> Générer un nouveau lien (désactive l’ancien)
                        </button>
                    </div>
                </div>
            , document.body)}
        </>
    );
}
