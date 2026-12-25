'use client';

import { CalendarDays, Wallet } from 'lucide-react';
import { MAX_INSTALLMENTS, dh, firstInstallment, monthsOfDuration } from '@/lib/installments';

interface Props {
    months: number;                 // 1 = paid at once
    onChange: (months: number) => void;
    price: number;
    duration?: string | null;       // "6 mois": proposed number of months
    dark?: boolean;
}

// How a training is paid: every month, or everything at once
export default function PaymentModePicker({ months, onChange, price, duration, dark }: Props) {
    const monthly = months > 1;
    const button = (on: boolean) => `flex items-center justify-center gap-1 px-1 py-2 rounded-lg border-2 text-[13px] whitespace-nowrap font-semibold transition-colors ${on
        ? 'border-blue-500 bg-blue-600 text-white'
        : dark ? 'border-gray-700 bg-gray-900 text-gray-300' : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'}`;
    return (
        <div className="space-y-2">
            <div className="grid grid-cols-[1.2fr_1fr] gap-2">
                <button type="button" aria-pressed={monthly} onClick={() => !monthly && onChange(Math.max(2, monthsOfDuration(duration) ?? 2))} className={button(monthly)}>
                    <CalendarDays size={16} className="shrink-0" /> Par mois
                </button>
                <button type="button" aria-pressed={!monthly} onClick={() => onChange(1)} className={button(!monthly)}>
                    <Wallet size={16} className="shrink-0" /> Direct
                </button>
            </div>
            {monthly && (
                <div className={`flex flex-wrap items-center gap-2 text-sm ${dark ? 'text-gray-300' : 'text-gray-600'}`}>
                    <select value={months} onChange={e => onChange(Number(e.target.value))} aria-label="Nombre de mois"
                        className={`rounded-lg border px-2 py-1.5 ${dark ? 'bg-gray-900 border-gray-700 text-gray-200' : 'bg-white border-gray-200'}`}>
                        {Array.from({ length: MAX_INSTALLMENTS - 1 }, (_, i) => i + 2).map(n => <option key={n} value={n}>{n} mois</option>)}
                    </select>
                    {price > 0 && <b className="whitespace-nowrap">× {dh(firstInstallment(price, months))}</b>}
                </div>
            )}
        </div>
    );
}
