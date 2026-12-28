'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Ban, CheckCircle2, HelpCircle, Loader2 } from 'lucide-react';
import api from '@/lib/api';
import { getDefaultLogo } from '@/lib/branding';
import { arabicDate, arabicHours, CertificateType, MENTIONS, TYPE_LABELS } from '@/lib/certificates';

// Opened by the QR code of a certificate: says whether the paper is genuine
function Verification() {
    const token = useSearchParams().get('t') || '';
    const [data, setData] = useState<any>(null);
    const [state, setState] = useState<'LOADING' | 'FOUND' | 'UNKNOWN' | 'ERROR'>('LOADING');

    useEffect(() => {
        if (!token) { setState('UNKNOWN'); return; }
        api.get(`/public/certificate/${encodeURIComponent(token)}`)
            .then(r => { setData(r.data.data); setState('FOUND'); })
            .catch(e => setState(e?.response?.status === 404 ? 'UNKNOWN' : 'ERROR'));
    }, [token]);

    if (state === 'LOADING') return <Loader2 className="mx-auto my-24 animate-spin text-gray-500" />;
    const valid = state === 'FOUND' && !data.revoked;
    const [Icon, tone, title, text] = valid
        ? [CheckCircle2, 'bg-green-50 text-green-800', 'شهادة صحيحة', 'هذه الشهادة مسجلة لدى المركز'] as const
        : state === 'FOUND' ? [Ban, 'bg-red-50 text-red-800', 'شهادة ملغاة', 'ألغى المركز هذه الشهادة ولم تعد صالحة'] as const
            : state === 'UNKNOWN' ? [Ban, 'bg-red-50 text-red-800', 'شهادة غير معروفة', 'لا توجد أي شهادة مسجلة بهذا الرمز'] as const
                : [HelpCircle, 'bg-orange-50 text-orange-900', 'تعذّر التحقق', 'تحقق من اتصالك بالإنترنت ثم أعد المحاولة'] as const;
    const rows: [string, React.ReactNode][] = data ? [
        ['الاسم', data.studentName],
        ['نوع الشهادة', data.title || TYPE_LABELS[data.type as CertificateType]?.ar],
        [data.type === 'APPRECIATION' ? 'المناسبة' : 'التكوين', data.trainingName],
        ['المدة', data.hours ? arabicHours(data.hours) : ''],
        ['الميزة', data.mention ? data.mentionLabel || MENTIONS[data.mention]?.ar : ''],
        ['تاريخ البداية', arabicDate(data.startDate)],
        ['تاريخ النهاية', arabicDate(data.endDate)],
        ['تاريخ الإصدار', arabicDate(data.issuedOn)],
        ['رقم الشهادة', <bdi key="n">{data.number}</bdi>],
    ] : [];

    return (
        <>
            {data && (
                <div className="text-center mb-5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={data.school.logo || getDefaultLogo()} alt="" className="h-28 mx-auto object-contain" />
                    <p className="mt-2 font-semibold text-gray-800">{data.school.schoolName}</p>
                </div>
            )}
            <div className={`rounded-2xl p-6 text-center ${tone}`}>
                <Icon size={56} className="mx-auto" />
                <h1 className="mt-2 text-2xl font-bold">{title}</h1>
                <p>{text}</p>
            </div>
            {data && (
                <dl className="mt-5 divide-y divide-gray-200">
                    {rows.filter(([, value]) => value).map(([label, value]) => (
                        <div key={label} className="flex justify-between gap-6 py-3"><dt className="text-gray-600 shrink-0">{label}</dt><dd className="font-semibold text-gray-900 text-left">{value}</dd></div>
                    ))}
                </dl>
            )}
        </>
    );
}

export default function AttestationPage() {
    return (
        <main dir="rtl" lang="ar" className="min-h-screen bg-white" style={{ fontFamily: 'var(--font-cairo), var(--font-cairo-ar), Tahoma, sans-serif' }}>
            <div className="max-w-md mx-auto px-5 py-8"><Suspense fallback={null}><Verification /></Suspense></div>
        </main>
    );
}
