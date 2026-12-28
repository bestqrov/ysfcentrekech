'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Ban, CheckCircle2, HelpCircle, Loader2 } from 'lucide-react';
import api from '@/lib/api';
import { getDefaultLogo } from '@/lib/branding';
import { arabicDate, CertificateType, hoursText, KEYS } from '@/lib/certificates';
import { dirOf, Language, TextKey, withDefaults } from '@/lib/certificateTexts';

// In the language of the certificate; Arabic when the code is unknown
const WORDS: Record<Language, Record<string, string>> = {
    AR: { valid: 'شهادة صحيحة', validText: 'هذه الشهادة مسجلة لدى المركز', revoked: 'شهادة ملغاة', revokedText: 'ألغى المركز هذه الشهادة ولم تعد صالحة', name: 'الاسم', type: 'نوع الشهادة', training: 'التكوين', occasion: 'المناسبة', test: 'الاختبار', hours: 'المدة', mention: 'الميزة', start: 'تاريخ البداية', end: 'تاريخ النهاية', issued: 'تاريخ الإصدار', number: 'رقم الشهادة' },
    FR: { valid: 'Attestation authentique', validText: 'Cette attestation est enregistrée par le centre', revoked: 'Attestation annulée', revokedText: "Le centre a annulé cette attestation, elle n'est plus valable", name: 'Nom', type: 'Type', training: 'Formation', occasion: 'Occasion', test: 'Test', hours: 'Durée', mention: 'Mention', start: 'Début', end: 'Fin', issued: 'Délivrée le', number: 'Numéro' },
    EN: { valid: 'Genuine certificate', validText: 'This certificate is registered by the centre', revoked: 'Certificate cancelled', revokedText: 'The centre has cancelled this certificate, it is no longer valid', name: 'Name', type: 'Type', training: 'Course', occasion: 'Occasion', test: 'Test', hours: 'Duration', mention: 'Grade', start: 'Start', end: 'End', issued: 'Issued on', number: 'Number' },
};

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
    const language: Language = data?.language || 'AR';
    const w = WORDS[language];
    const standard = withDefaults(null, language);
    const valid = state === 'FOUND' && !data.revoked;
    const [Icon, tone, title, text] = valid
        ? [CheckCircle2, 'bg-green-50 text-green-800', w.valid, w.validText] as const
        : state === 'FOUND' ? [Ban, 'bg-red-50 text-red-800', w.revoked, w.revokedText] as const
            : state === 'UNKNOWN' ? [Ban, 'bg-red-50 text-red-800', 'شهادة غير معروفة', 'لا توجد أي شهادة مسجلة بهذا الرمز'] as const
                : [HelpCircle, 'bg-orange-50 text-orange-900', 'تعذّر التحقق', 'تحقق من اتصالك بالإنترنت ثم أعد المحاولة'] as const;
    const rows: [string, React.ReactNode][] = data ? [
        [w.name, data.studentName],
        [w.type, data.title || standard[KEYS[data.type as CertificateType].title]],
        [data.type === 'APPRECIATION' ? w.occasion : data.type === 'TEST' ? w.test : w.training, data.trainingName],
        [w.hours, data.hours ? hoursText(data.hours, language) : ''],
        [w.mention, data.mention ? data.mentionLabel || standard[data.mention as TextKey] : ''],
        [w.start, arabicDate(data.startDate)],
        [w.end, arabicDate(data.endDate)],
        [w.issued, arabicDate(data.issuedOn)],
        [w.number, <bdi key="n">{data.number}</bdi>],
    ] : [];

    return (
        <div dir={dirOf(language)} lang={language.toLowerCase()}>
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
                        <div key={label} className="flex justify-between gap-6 py-3"><dt className="text-gray-600 shrink-0">{label}</dt><dd className="font-semibold text-gray-900 text-end">{value}</dd></div>
                    ))}
                </dl>
            )}
        </div>
    );
}

export default function AttestationPage() {
    return (
        <main dir="rtl" lang="ar" className="min-h-screen bg-white" style={{ fontFamily: 'var(--font-cairo), var(--font-cairo-ar), Tahoma, sans-serif' }}>
            <div className="max-w-md mx-auto px-5 py-8"><Suspense fallback={null}><Verification /></Suspense></div>
        </main>
    );
}
