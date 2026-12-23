'use client';

import { useState } from 'react';
import { FileText, ChevronDown } from 'lucide-react';
import { Holiday, HOLIDAY_TYPES, typeOf, fmtRange } from '@/lib/holidays';

// Remaining holidays of the year with their type (the next ones first, the rest
// behind « Voir tout »), plus the official calendar document
export default function HolidayList({ holidays, calendar, empty = 'Aucune vacance prévue prochainement.', initial = 4 }: {
    holidays: Holiday[];
    calendar?: { url: string; fileName: string; mimeType: string } | null;
    empty?: string;
    initial?: number;
}) {
    const [all, setAll] = useState(false);
    const shown = all ? holidays : holidays.slice(0, initial);
    return (
        <div className="space-y-2">
            {holidays.length === 0 && <p className="text-xs text-gray-400">{empty}</p>}
            {shown.map((h, i) => {
                const t = HOLIDAY_TYPES[typeOf(h)];
                return (
                    <div key={i} className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm ${t.chip}`}>
                        <span className="text-base leading-5">{t.icon}</span>
                        <span className="flex-1 min-w-0">
                            <b className="block font-semibold leading-5">{h.label}</b>
                            <span className="block text-xs opacity-80">{fmtRange(h)} · {t.label}</span>
                        </span>
                    </div>
                );
            })}
            {holidays.length > initial && (
                <button type="button" onClick={() => setAll(v => !v)} className="w-full flex items-center justify-center gap-1 text-xs font-semibold text-gray-600 hover:text-gray-900 py-1">
                    {all ? 'Voir moins' : `Voir tout (${holidays.length})`} <ChevronDown size={14} className={all ? 'rotate-180' : ''} />
                </button>
            )}
            {calendar && (
                <a href={calendar.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-xl border border-dashed border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">
                    <FileText size={16} className="text-gray-500 shrink-0" /> Calendrier officiel des vacances
                </a>
            )}
        </div>
    );
}
