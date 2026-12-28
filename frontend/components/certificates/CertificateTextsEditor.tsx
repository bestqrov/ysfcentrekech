'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { CertificateContent, CertificateDesign, certificatesService } from '@/lib/certificates';
import { AllTexts, CertificateTexts, DEFAULT_TEXTS, Language, LANGUAGE_IDS, LANGUAGES, TEXT_FIELDS, TEXT_GROUPS, TextField, textProblem, withDefaults } from '@/lib/certificateTexts';
import CertificatePreview from './CertificatePreview';
import CertificateTextInput from './CertificateTextInput';
import { changedStyles, styleKeyOf } from '@/lib/certificateStyles';
import CommonStyles from './CommonStyles';
import DesignPicker from './DesignPicker';
import LanguagePicker from './LanguagePicker';

const SAMPLE: CertificateContent = {
    type: 'SUCCESS', design: 'WAVES', studentName: '', gender: 'F', cin: 'X000000', trainingName: '', hours: 120,
    startDate: '2026-09-01', endDate: '2026-12-20', mention: 'TRES_BIEN', issuedOn: '2026-12-28', number: 'APERÇU',
};
const SAMPLE_WORDS: Record<Language, { name: string; training: string; occasion: string }> = {
    AR: { name: 'الاسم الكامل', training: 'اسم التكوين', occasion: 'المناسبة' },
    FR: { name: 'Nom complet', training: 'Nom de la formation', occasion: 'Occasion' },
    EN: { name: 'Full Name', training: 'Course name', occasion: 'Occasion' },
};
type Drafts = Record<Language, CertificateTexts>;
const drafts = (texts: AllTexts): Drafts => ({ AR: withDefaults(texts.AR, 'AR'), FR: withDefaults(texts.FR, 'FR'), EN: withDefaults(texts.EN, 'EN') });

interface Props { texts: AllTexts; logo?: string | null; ownModel: boolean; onSaved: (texts: AllTexts) => void }

// Every title and sentence printed on the certificates, in each language
export default function CertificateTextsEditor({ texts, logo, ownModel, onSaved }: Props) {
    const [all, setAll] = useState(() => drafts(texts));
    const [language, setLanguage] = useState<Language>('AR');
    const [design, setDesign] = useState<CertificateDesign>('WAVES');
    const [show, setShow] = useState<Partial<CertificateContent>>({});
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

    const draft = all[language], original = DEFAULT_TEXTS[language], words = SAMPLE_WORDS[language];
    const saved = drafts(texts);
    const dirty = LANGUAGE_IDS.some(l => TEXT_FIELDS.some(f => all[l][f.key] !== saved[l][f.key]) || Object.keys(changedStyles(all[l], saved[l])).length > 0);
    const standard = TEXT_FIELDS.every(f => draft[f.key] === original[f.key]) && !Object.keys(changedStyles(draft, original)).length;
    const free = show.type === 'APPRECIATION' || show.type === 'TEST';

    const change = (f: TextField, value: string) => { setMessage(null); setAll(a => ({ ...a, [language]: { ...a[language], [f.key]: value } })); };
    const restyle = (change: Partial<CertificateTexts>) => { setMessage(null); setAll(a => ({ ...a, [language]: { ...a[language], ...change } })); };
    // The design shown changes only when the current one does not print this text
    const focus = (f: TextField) => {
        // Printed by every model, the school's included
        if (f.key === 'scan') return;
        setShow(f.show || {});
        if (f.designs ? !f.designs.includes(design) : design === 'SCHOOL') setDesign(f.designs?.[0] || 'WAVES');
    };
    const pick = (d: CertificateDesign) => { setDesign(d); if (d === 'SCHOOL') setShow({ type: 'TEST' }); else if (show.type === 'TEST') setShow({}); };
    const save = async () => {
        for (const l of LANGUAGE_IDS) {
            const wrong = TEXT_FIELDS.find(f => textProblem(f, all[l][f.key]));
            if (wrong) { setLanguage(l); setMessage({ ok: false, text: `${LANGUAGES[l].label}, ${wrong.label} : ${textProblem(wrong, all[l][wrong.key])}` }); return; }
        }
        setSaving(true);
        setMessage(null);
        try {
            const changed = Object.fromEntries(LANGUAGE_IDS.map(l => [l, { ...Object.fromEntries(TEXT_FIELDS.filter(f => all[l][f.key].trim() !== DEFAULT_TEXTS[l][f.key]).map(f => [f.key, all[l][f.key]])), ...changedStyles(all[l], DEFAULT_TEXTS[l]) }])) as AllTexts;
            const result = await certificatesService.saveTexts(changed);
            setAll(drafts(result));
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
                <LanguagePicker value={language} onChange={setLanguage} />
                <CommonStyles texts={draft} training="Formation, occasion ou test" onChange={restyle} />
                {TEXT_GROUPS.map(group => (
                    <fieldset key={group.title} className="min-w-0">
                        <legend className="font-bold text-gray-900 mb-2">{group.title}</legend>
                        <div className="space-y-3">
                            {group.fields.map(f => <CertificateTextInput key={f.key} id={`text-${f.key}`} field={f} language={language} value={draft[f.key]} original={original[f.key]} onFocus={() => focus(f)} onChange={v => change(f, v)}
                                style={draft[styleKeyOf(f.key)!]} onStyle={v => restyle({ [styleKeyOf(f.key)!]: v })} />)}
                        </div>
                    </fieldset>
                ))}
            </div>

            <div className="space-y-4 lg:sticky lg:top-4 phone:order-1">
                <DesignPicker ownModel={ownModel} value={design} onChange={pick} />
                <CertificatePreview logo={logo} content={{
                    ...SAMPLE, ...show, studentName: words.name, trainingName: free ? words.occasion : words.training,
                    ...(free && { cin: null, hours: null, startDate: null, endDate: null }), design, language, texts: draft,
                }} />
                <p className="text-sm text-gray-600">Ces textes servent à toutes les nouvelles attestations. Les mots entre accolades, comme {'{cin}'}, sont remplacés automatiquement. Un texte vide n&apos;est pas imprimé. Les attestations déjà délivrées gardent leurs textes.</p>
                {message && <p role={message.ok ? 'status' : 'alert'} className={`rounded-lg p-3 text-sm ${message.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>{message.text}</p>}
                <div className="flex flex-wrap gap-3">
                    <button type="button" onClick={save} disabled={saving || !dirty} className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50">
                        {saving && <Loader2 size={18} className="animate-spin" />} Enregistrer les textes
                    </button>
                    <button type="button" disabled={saving || standard} onClick={() => { setMessage(null); setAll(a => ({ ...a, [language]: withDefaults(null, language) })); }} className="py-2.5 px-4 rounded-lg border border-gray-300 text-gray-700 font-semibold hover:bg-gray-50 disabled:opacity-50">Tout rétablir</button>
                </div>
            </div>
        </div>
    );
}
