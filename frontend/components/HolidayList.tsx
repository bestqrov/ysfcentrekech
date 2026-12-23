'use client';

import { FileText } from 'lucide-react';
import { Holiday, HOLIDAY_TYPES, typeOf, fmtRange } from '@/lib/holidays';

// Upcoming holidays with their type, plus the official calendar document
export default function HolidayList({ holidays, calendar, empty = 'Aucune vacance prévue prochainement.' }: {
    holidays: Holiday[];
    calendar?: { url: string; fileName: string; mimeType: string } | null;
    empty?: string;
}) {
    return (
        <div className="space-y-2">
            {holidays.length === 0 && <p className="text-xs text-gray-400">{empty}</p>}
            {holidays.map((h, i) => {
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
            {calendar && (
                <a href={calendar.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-xl border border-dashed border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">
                    <FileText size={16} className="text-gray-500 shrink-0" /> Calendrier officiel des vacances
                </a>
            )}
        </div>
    );
}
