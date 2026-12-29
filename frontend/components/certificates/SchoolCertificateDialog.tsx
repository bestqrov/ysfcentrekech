'use client';

import { useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { Certificate, certificatesService } from '@/lib/certificates';
import { AllTexts, CertificateTexts, Language, LANGUAGES, printedFields, textProblem, withDefaults } from '@/lib/certificateTexts';
import { CertificateImage } from '@/lib/certificateImages';
import { CertificateDesign } from '@/lib/certificateDesigns';
import { changedStyles, styleKeyOf } from '@/lib/certificateStyles';
import CommonStyles from './CommonStyles';
import CertificatePreview from './CertificatePreview';
import CertificateTextInput from './CertificateTextInput';
import DesignPicker from './DesignPicker';
import ImagePicker from './ImagePicker';
import IssuedPanel from './IssuedPanel';
import LanguagePicker from './LanguagePicker';

interface Student { studentId: string; name: string; training: string } // training: the one the student is registered in, or ''
interface Props {
    students: Student[];
    known: Certificate[];
    texts: AllTexts;
    images: CertificateImage[];
    onImage: (image: CertificateImage) => void;
    city?: string;
    logo?: string | null;
    onDesign: (design: CertificateDesign) => void; // another design instead
    onIssued: () => void;
    onClose: () => void;
}

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const INPUT = 'w-full px-3 py-2 border border-gray-300 rounded-lg bg-white font-normal';
const LABEL = 'block text-sm font-semibold text-gray-700';
const ENGLISH: Record<Language, string> = { AR: 'اللغة الإنجليزية', FR: 'Anglais', EN: 'English' };
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

// The school's own model (English Test, or another picture): everything is filled in, only to be checked
export default function SchoolCertificateDialog({ students, known, texts, images, onImage, city: schoolCity, logo, onDesign, onIssued, onClose }: Props) {
    const nameIn = (s: Student, l: Language) => known.find(c => c.studentId === s.studentId && (c.language || 'AR') === l)?.studentName || s.name;
    const [language, setLanguageState] = useState<Language>('EN');
    const [people, setPeople] = useState(() => students.map(s => ({ ...s, printed: nameIn(s, 'EN'), test: ENGLISH.EN })));
    const [city, setCity] = useState(schoolCity || '');
    const [issuedOn, setIssuedOn] = useState(today());
    const [own, setOwn] = useState<AllTexts>({ AR: {}, FR: {}, EN: {} }); // changed for these certificates only
    const [picture, setPicture] = useState<CertificateImage | null>(null); // null = English Test
    const [shown, setShown] = useState(0);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [issued, setIssued] = useState<Certificate[] | null>(null);

    const inWords = LANGUAGES[language].inWords;
    const centre = withDefaults(texts[language], language);
    const draft: CertificateTexts = { ...centre, ...own[language] };
    const printed: CertificateTexts = { ...draft, schoolPlace: city.trim() ? draft.schoolPlace.replace('{ville}', city.trim()) : draft.schoolPlace };
    const fields = printedFields({ type: 'TEST', design: 'SCHOOL', genders: [], mentions: [], withCin: false });
    const setTexts = (change: Partial<CertificateTexts>) => { setError(''); setOwn(o => ({ ...o, [language]: { ...o[language], ...change } })); };
    const person = people[shown];
    const several = people.length > 1;

    const setPerson = (i: number, change: { printed?: string; test?: string }) => { setError(''); setShown(i); setPeople(list => list.map((p, k) => (k === i ? { ...p, ...change } : p))); };
    const setTests = (test: (p: Student) => string) => { setError(''); setPeople(list => list.map(p => ({ ...p, test: test(p) }))); };
    // What the certificate is in: English, or the name given to the picture
    const subject = (l: Language, i = picture) => i?.name || ENGLISH[l];
    const follow = (from: string, to: string) => (test: string) => (test.startsWith(from) ? to + test.slice(from.length) : test);
    const setImage = (i: CertificateImage | null) => {
        const change = follow(subject(language), subject(language, i));
        setPeople(list => list.map(p => ({ ...p, test: change(p.test) })));
        setError('');
        setPicture(i);
    };
    const setLanguage = (l: Language) => {
        // Follows the language, except what was typed by hand
        setPeople(list => list.map(p => ({ ...p, printed: p.printed === nameIn(p, language) ? nameIn(p, l) : p.printed, test: follow(subject(language), subject(l))(p.test) })));
        setError('');
        setLanguageState(l);
    };

    const save = async () => {
        const noName = people.find(p => !p.printed.trim()), noTest = people.find(p => !p.test.trim());
        if (noName) { setError(`Écrivez le nom de ${noName.name}`); return; }
        if (noTest) { setError(`Écrivez le test ou niveau de ${noTest.name}`); return; }
        const wrong = fields.find(f => textProblem(f, draft[f.key]));
        if (wrong) { setError(`${wrong.label} : ${textProblem(wrong, draft[wrong.key])}`); return; }
        setError('');
        setSaving(true);
        try {
            setIssued((await certificatesService.issue({
                type: 'TEST', language, issuedOn, imageId: picture?.id,
                texts: { ...Object.fromEntries(fields.filter(f => printed[f.key].trim() !== centre[f.key]).map(f => [f.key, printed[f.key]])), ...changedStyles(printed, centre) },
                people: people.map(p => ({ studentId: p.studentId, name: p.printed, training: p.test })),
            })).map(c => ({ ...c, image: picture?.data })));
            onIssued();
        } catch (e: any) {
            setError(e?.response?.data?.message || "Échec de l'enregistrement");
        } finally {
            setSaving(false);
        }
    };

    const chip = (label: string, onClick: () => void) => <button key={label} type="button" onClick={onClick} className="px-3 py-1.5 rounded-full border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-50">{label}</button>;

    return (
        <div className="!mt-0 sheet fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 phone:p-2">
            <div role="dialog" aria-label="Certificats de l'école" className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[94vh] flex flex-col">
                <div className="flex items-center justify-between gap-3 px-6 phone:px-4 py-4 border-b">
                    <h2 className="text-lg font-bold text-gray-900">Modèle de l&apos;école · {several ? `${people.length} personnes` : people[0].name}</h2>
                    <button onClick={onClose} aria-label="Fermer" className="text-gray-500 hover:text-gray-700"><X size={22} /></button>
                </div>

                {issued ? <IssuedPanel issued={issued} logo={logo} onClose={onClose} /> : (
                    <div className="overflow-y-auto p-6 phone:p-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-6">
                        <div className="space-y-4">
                            <div>
                                <p className={`${LABEL} mb-1`}>Langue du certificat</p>
                                <LanguagePicker value={language} onChange={setLanguage} />
                            </div>
                            <div>
                                <p className={`${LABEL} mb-1`}>Image</p>
                                <ImagePicker images={images} value={picture?.id || ''} none="English Test" onChange={id => setImage(images.find(i => i.id === id) || null)} onAdded={i => { onImage(i); setImage(i); }} />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <label className={LABEL}>Fait à<input dir="auto" value={city} maxLength={40} onChange={e => setCity(e.target.value)} className={`mt-1 ${INPUT}`} /></label>
                                <label className={LABEL}>Date<input type="date" value={issuedOn} onChange={e => setIssuedOn(e.target.value)} className={`mt-1 ${INPUT}`} /></label>
                            </div>
                            <div>
                                <p className={`${LABEL} mb-2`}>Test ou niveau{several && ', pour tous'}</p>
                                <div className="flex flex-wrap gap-2">
                                    {chip(subject(language), () => setTests(() => subject(language)))}
                                    {LEVELS.map(l => chip(l, () => setTests(() => `${subject(language)} ${l}`)))}
                                    {people.some(p => p.training) && chip(several ? 'Leur formation' : 'Sa formation', () => setTests(p => p.training || subject(language)))}
                                </div>
                            </div>
                            <div>
                                <p className={LABEL}>{several ? 'Noms et tests' : 'Nom et test'} ({inWords})</p>
                                <div className="mt-1 divide-y divide-gray-100 border border-gray-200 rounded-lg max-h-80 overflow-y-auto">
                                    {people.map((p, i) => (
                                        <div key={p.studentId} className={`p-3 space-y-2 ${shown === i && several ? 'bg-blue-50/60' : ''}`} onFocus={() => setShown(i)}>
                                            {several && <p className="text-sm text-gray-600">{p.name}</p>}
                                            <input dir="auto" aria-label={`Nom imprimé de ${p.name}`} value={p.printed} maxLength={70} onChange={e => setPerson(i, { printed: e.target.value })} className={INPUT} />
                                            <input dir="auto" aria-label={`Test ou niveau de ${p.name}`} value={p.test} maxLength={90} onChange={e => setPerson(i, { test: e.target.value })} className={INPUT} />
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <details open className="border border-gray-200 rounded-lg">
                                <summary className="px-4 py-3 cursor-pointer font-bold text-gray-900">Titre et textes</summary>
                                <div className="px-4 pb-4 space-y-3">
                                    <p className="text-sm text-gray-600">Pour {several ? 'ces certificats' : 'ce certificat'} seulement. Pour tous les suivants, utilisez l&apos;onglet Textes.</p>
                                    <CommonStyles texts={draft} training="Test ou niveau" onChange={setTexts} />
                                    {fields.map(f => <CertificateTextInput key={f.key} id={`own-${f.key}`} field={f} language={language} value={draft[f.key]} original={centre[f.key]}
                                        onChange={v => setTexts({ [f.key]: v })} style={draft[styleKeyOf(f.key)!]} originalStyle={centre[styleKeyOf(f.key)!]} onStyle={v => setTexts({ [styleKeyOf(f.key)!]: v })} />)}
                                </div>
                            </details>
                        </div>

                        <div className="space-y-4 lg:sticky lg:top-0 lg:self-start">
                            <DesignPicker ownModel value="SCHOOL" onChange={d => { if (d !== 'SCHOOL') onDesign(d); }} />
                            <CertificatePreview logo={logo} content={{ type: 'TEST', design: 'SCHOOL', language, texts: printed, studentName: person.printed, trainingName: person.test, issuedOn, number: 'APERÇU', image: picture?.data }} />
                            {error && <p role="alert" className="rounded-lg bg-red-50 text-red-700 p-3 text-sm">{error}</p>}
                            <button onClick={save} disabled={saving} className="w-full flex items-center justify-center gap-2 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-60">
                                {saving && <Loader2 size={18} className="animate-spin" />} {several ? `Délivrer les ${people.length} certificats` : 'Délivrer le certificat'}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
