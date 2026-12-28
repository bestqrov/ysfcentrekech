'use client';

import { useState } from 'react';
import { Loader2, RotateCcw } from 'lucide-react';
import { CertificateContent, CertificateDesign, certificatesService, DESIGN_LABELS } from '@/lib/certificates';
import { CertificateTexts, DEFAULT_TEXTS, TEXT_FIELDS, TEXT_GROUPS, TextField, textProblem, withDefaults } from '@/lib/certificateTexts';
import CertificatePreview from './CertificatePreview';

const SAMPLE: CertificateContent = {
    type: 'SUCCESS', design: 'WAVES', studentName: 'الاسم الكامل', gender: 'F', cin: 'X000000', trainingName: 'اسم التكوين', hours: 120,
    startDate: '2026-09-01', endDate: '2026-12-20', mention: 'TRES_BIEN', issuedOn: '2026-12-28', number: 'APERÇU',
};

interface Props { texts: Partial<CertificateTexts>; logo?: string | null; onSaved: (texts: Partial<CertificateTexts>) => void }

// Every title and sentence printed on the certificates
export default function CertificateTextsEditor({ texts, logo, onSaved }: Props) {
    const [draft, setDraft] = useState(() => withDefaults(texts));
    const [design, setDesign] = useState<CertificateDesign>('WAVES');
    const [show, setShow] = useState<Partial<CertificateContent>>({});
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

    const saved = withDefaults(texts);
    const dirty = TEXT_FIELDS.some(f => draft[f.key] !== saved[f.key]);
    const standard = TEXT_FIELDS.every(f => draft[f.key] === DEFAULT_TEXTS[f.key]);

    const change = (f: TextField, value: string) => { setMessage(null); setDraft(d => ({ ...d, [f.key]: value })); };
    const focus = (f: TextField) => { setShow(f.show || {}); if (f.show?.design) setDesign(f.show.design); };
    const save = async () => {
        const wrong = TEXT_FIELDS.find(f => textProblem(f, draft[f.key]));
        if (wrong) { setMessage({ ok: false, text: `${wrong.label} : ${textProblem(wrong, draft[wrong.key])}` }); return; }
        setSaving(true);
        setMessage(null);
        try {
            const changed = Object.fromEntries(TEXT_FIELDS.filter(f => draft[f.key].trim() !== DEFAULT_TEXTS[f.key]).map(f => [f.key, draft[f.key]]));
            const result = await certificatesService.saveTexts(changed);
            setDraft(withDefaults(result));
            onSaved(result);
            setMessage({ ok: true, text: 'Textes enregistrés' });
        } catch (e: any) {
            setMessage({ ok: false, text: e?.response?.data?.message || "Échec de l'enregistrement" });
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="p-5 phone:p-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-6 items-start">
            <div className="space-y-6 phone:order-2">
                {TEXT_GROUPS.map(group => (
                    <fieldset key={group.title}>
                        <legend className="font-bold text-gray-900 mb-2">{group.title}</legend>
                        <div className="space-y-3">
                            {group.fields.map(f => {
                                const problem = textProblem(f, draft[f.key]);
                                return (
                                    <div key={f.key}>
                                        <div className="flex items-center justify-between gap-2 min-h-[24px]">
                                            <label htmlFor={`text-${f.key}`} className="text-sm font-semibold text-gray-700">{f.label}</label>
                                            {draft[f.key] !== DEFAULT_TEXTS[f.key] && (
                                                <button type="button" onClick={() => { focus(f); change(f, DEFAULT_TEXTS[f.key]); }} aria-label={`Rétablir : ${f.label}`} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"><RotateCcw size={12} /> Rétablir</button>
                                            )}
                                        </div>
                                        <input id={`text-${f.key}`} dir="rtl" value={draft[f.key]} maxLength={f.max} onFocus={() => focus(f)} onChange={e => change(f, e.target.value)} aria-invalid={!!problem}
                                            placeholder="(rien ne sera imprimé)" className={`w-full px-3 py-2 border rounded-lg bg-white ${problem ? 'border-red-500' : 'border-gray-300'}`} />
                                        {problem && <p className="mt-1 text-xs text-red-700">{problem}</p>}
                                    </div>
                                );
                            })}
                        </div>
                    </fieldset>
                ))}
            </div>

            <div className="space-y-4 lg:sticky lg:top-4 phone:order-1">
                <div className="flex gap-3">
                    {(Object.keys(DESIGN_LABELS) as CertificateDesign[]).map(d => (
                        <button key={d} type="button" aria-pressed={design === d} onClick={() => setDesign(d)}
                            className={`flex-1 py-2 rounded-lg border font-semibold text-sm ${design === d ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`}>{DESIGN_LABELS[d]}</button>
                    ))}
                </div>
                <CertificatePreview logo={logo} content={{ ...SAMPLE, ...show, design, texts: draft }} />
                <p className="text-sm text-gray-600">Les mots entre accolades, comme {'{cin}'}, sont remplacés automatiquement. Un texte vide n&apos;est pas imprimé. Les attestations déjà délivrées gardent leurs textes.</p>
                {message && <p role={message.ok ? 'status' : 'alert'} className={`rounded-lg p-3 text-sm ${message.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>{message.text}</p>}
                <div className="flex flex-wrap gap-3">
                    <button type="button" onClick={save} disabled={saving || !dirty} className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50">
                        {saving && <Loader2 size={18} className="animate-spin" />} Enregistrer les textes
                    </button>
                    <button type="button" disabled={saving || standard} onClick={() => { setMessage(null); setDraft(withDefaults()); }} className="py-2.5 px-4 rounded-lg border border-gray-300 text-gray-700 font-semibold hover:bg-gray-50 disabled:opacity-50">Tout rétablir</button>
                </div>
            </div>
        </div>
    );
}
