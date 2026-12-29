'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronRight, MessageCircle, Phone, Search, X } from 'lucide-react';
import { getStudents } from '@/lib/services/students';
import { waLink } from '@/lib/whatsapp';

const plain = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const round = 'w-11 h-11 shrink-0 rounded-full flex items-center justify-center';

// Full-screen student search opened from the top bar on phones
export default function StudentSearchSheet({ base, onClose }: { base: '/admin' | '/secretary'; onClose: () => void }) {
    const router = useRouter();
    const [students, setStudents] = useState<any[] | null>(null);
    const [error, setError] = useState(false);
    const [query, setQuery] = useState('');

    useEffect(() => { getStudents().then(setStudents).catch(() => setError(true)); }, []);
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);

    const q = plain(query.trim());
    const found = q.length < 2 ? [] : (students || [])
        .filter(s => plain(`${s.name} ${s.surname} ${s.name} ${s.phone || ''} ${s.parentPhone || ''} ${s.cin || ''}`).includes(q))
        .slice(0, 20);
    const message = error ? 'Impossible de charger les élèves'
        : q.length < 2 ? 'Tapez au moins 2 lettres ou chiffres'
            : !students ? 'Chargement...'
                : !found.length ? 'Aucun élève trouvé' : '';

    return (
        <div role="dialog" aria-modal="true" aria-label="Chercher un élève" className="search-sheet lg:hidden fixed inset-0 z-50 flex flex-col bg-white dark:bg-gray-900">
            <div className="flex items-center gap-2 px-3 h-16 shrink-0 border-b border-gray-200 dark:border-gray-700">
                <div className="relative flex-1">
                    <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
                    <input
                        autoFocus type="text" inputMode="search" autoComplete="off" value={query} onChange={e => setQuery(e.target.value)}
                        aria-label="Chercher un élève" placeholder="Nom, téléphone ou CIN"
                        className="w-full h-11 pl-10 pr-3 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>
                <button type="button" onClick={onClose} aria-label="Fermer" className={`${round} text-gray-600 dark:text-gray-300`}><X size={22} /></button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-800">
                {message && <p className={`py-10 text-center text-sm ${error ? 'text-red-600' : 'text-gray-500'}`}>{message}</p>}
                {found.map(s => {
                    const phone = s.phone || s.parentPhone;
                    const wa = waLink(phone, '');
                    const name = `${s.name} ${!s.surname || s.surname === '.' ? '' : s.surname}`.trim();
                    return (
                        <div key={s.id} className="flex items-center gap-2 pl-4 pr-3 py-2">
                            <button
                                type="button"
                                onClick={() => { onClose(); router.push(`${base}/students?dept=ALL&q=${encodeURIComponent(s.name)}`); }}
                                className="flex-1 min-w-0 min-h-[3rem] flex items-center gap-1 text-left"
                            >
                                <span className="min-w-0">
                                    <span className="block font-semibold text-gray-900 dark:text-white truncate">{name}</span>
                                    <span className="block text-sm text-gray-500 truncate">{phone || 'Pas de téléphone'}</span>
                                </span>
                                <ChevronRight size={18} className="ml-auto shrink-0 text-gray-400" />
                            </button>
                            {phone && <a href={`tel:${phone}`} aria-label={`Appeler ${name}`} className={`${round} bg-blue-50 text-blue-700`}><Phone size={19} /></a>}
                            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${name}`} className={`${round} bg-green-50 text-green-700`}><MessageCircle size={19} /></a>}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
