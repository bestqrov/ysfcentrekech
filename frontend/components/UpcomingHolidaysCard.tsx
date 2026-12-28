'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import HolidayList from '@/components/HolidayList';
import { Holiday } from '@/lib/holidays';

const pad = (n: number) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

// Holidays not over yet + official calendar, for staff dashboards
export default function UpcomingHolidaysCard({ initial = 6 }: { initial?: number }) {
    const [holidays, setHolidays] = useState<Holiday[] | null>(null);
    const [calendar, setCalendar] = useState<any>(null);

    useEffect(() => {
        api.get('/settings/public').then(r => {
            const d = r.data?.data || {};
            const t = today();
            setHolidays((d.holidays || []).filter((h: Holiday) => h.end >= t).sort((a: Holiday, b: Holiday) => a.start.localeCompare(b.start)));
            setCalendar(d.holidayCalendar || null);
        }).catch(() => setHolidays([]));
    }, []);

    return (
        <section className="rounded-2xl bg-white border border-gray-100 shadow-sm p-5">
            <h2 className="font-bold text-gray-900 mb-3">🌴 Vacances &amp; jours fériés</h2>
            {holidays === null ? <p className="text-sm text-gray-400">Chargement…</p> : <HolidayList holidays={holidays} calendar={calendar} initial={initial} />}
        </section>
    );
}
