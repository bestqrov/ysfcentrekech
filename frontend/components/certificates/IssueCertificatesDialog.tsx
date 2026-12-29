'use client';

import { useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { dh } from '@/lib/installments';
import {
    Certificate, CertificateDesign, CertificateType, certificatesService, Gender, MENTIONS, TYPE_LABELS,
} from '@/lib/certificates';
import { AllTexts, CertificateTexts, dirOf, Language, LANGUAGES, OCCASIONS, printedFields, TextKey, textProblem, withDefaults } from '@/lib/certificateTexts';
import { CertificateImage } from '@/lib/certificateImages';
import { changedStyles, styleKeyOf } from '@/lib/certificateStyles';
import CommonStyles from './CommonStyles';
import CertificatePreview from './CertificatePreview';
import CertificateTextInput from './CertificateTextInput';
import DesignPicker from './DesignPicker';
import ImagePicker from './ImagePicker';
import IssuedPanel from './IssuedPanel';
import LanguagePicker from './LanguagePicker';

export interface Trainee {
    inscriptionId: string; // '' = student chosen outside a training: APPRECIATION only
    studentId: string;
    name: string;
    category: string;
    cin?: string | null;
    date: string; // registration day
    remaining: number;
}

interface Props {
    trainees: Trainee[]; // all of the same training, or students
    known: Certificate[]; // earlier certificates, to start from what was typed before
    texts: AllTexts; // wording chosen by the centre
    images: CertificateImage[];
    onImage: (image: CertificateImage) => void;
    logo?: string | null;
    ownModel: boolean; // the school has its own model
    design?: CertificateDesign | null; // already chosen in the window of the school's model
    onSchool: () => void;
    onIssued: () => void;
    onClose: () => void;
}

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const FIELD = 'mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg bg-white font-normal';
const LABEL = 'block text-sm font-semibold text-gray-700';

export default function IssueCertificatesDialog({ trainees, known: earlier, texts, images, onImage, logo, ownModel, design: chosen, onSchool, onIssued, onClose }: Props) {
    // The school's own model has its own window: choosing it goes there
    const known = earlier.filter(c => c.design !== 'SCHOOL');
    const student = !trainees[0].inscriptionId;
    // Name and training as already written in that language, otherwise as registered
    const nameIn = (t: Trainee, l: Language) => known.find(c => c.studentId === t.studentId && (c.language || 'AR') === l)?.studentName || t.name;
    const trainingIn = (l: Language) => known.find(c => c.category === trainees[0].category && (c.language || 'AR') === l)?.trainingName || trainees[0].category;
    const [form, setForm] = useState(() => {
        const last = known.find(c => c.category === trainees[0].category);
        const startDate = trainees.length === 1 ? trainees[0].date : last?.startDate || '';
        return {
            type: (student ? 'APPRECIATION' : last?.type || 'SUCCESS') as CertificateType,
            // the one chosen last time for this training (or for students), then the last one of all
            design: (chosen || last?.design || known[0]?.design || 'WAVES') as CertificateDesign,
            imageId: images.find(i => i.id === last?.imageId && !i.archived)?.id || '', // remembered for each training
            language: (last?.language || 'AR') as Language,
            occasion: '',
            trainingName: last?.trainingName || trainees[0].category,
            hours: last?.hours ? String(last.hours) : '',
            startDate,
            // Not when this trainee registered after that course ended
            endDate: last?.endDate && last.endDate >= startDate ? last.endDate : '',
            issuedOn: today(),
        };
    });
    const [people, setPeople] = useState(() => trainees.map(t => {
        const before = known.find(c => c.studentId === t.studentId);
        return { ...t, printed: nameIn(t, form.language), gender: (before?.gender || '') as Gender | '', mention: '' };
    }));
    // Texts changed for this certificate only, by language
    const [own, setOwn] = useState<AllTexts>({ AR: {}, FR: {}, EN: {} });
    const [shown, setShown] = useState(0);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [issued, setIssued] = useState<Certificate[] | null>(null);

    const set = (change: Partial<typeof form>) => { setError(''); setForm(f => ({ ...f, ...change })); };
    const setPerson = (i: number, change: Partial<(typeof people)[number]>) => { setError(''); setShown(i); setPeople(list => list.map((p, k) => (k === i ? { ...p, ...change } : p))); };
    const owing = people.filter(p => p.remaining > 0);
    const person = people[shown];

    const free = form.type === 'APPRECIATION';
    const language = form.language;
    const image = images.find(i => i.id === form.imageId)?.data;
    const inWords = LANGUAGES[language].inWords;
    const centre = withDefaults(texts[language], language);
    const printed: CertificateTexts = { ...centre, ...own[language] };
    const setTexts = (change: Partial<CertificateTexts>) => { setError(''); setOwn(o => ({ ...o, [language]: { ...o[language], ...change } })); };
    const setLanguage = (l: Language) => {
        // What was typed by hand stays; what was filled in by itself follows the language
        setPeople(list => list.map(p => (p.printed === nameIn(p, language) ? { ...p, printed: nameIn(p, l) } : p)));
        set({ language: l, ...(form.trainingName === trainingIn(language) && { trainingName: trainingIn(l) }) });
    };
    const genders = Array.from(new Set(people.map(p => p.gender).filter(Boolean)));
    const fields = printedFields({
        type: form.type, design: form.design, genders: genders.length ? genders : ['F', 'M'],
        mentions: form.type === 'SUCCESS' ? people.map(p => p.mention).filter(Boolean) : [],
        withCin: !free && people.some(p => p.cin), ...(!free && { hours: Number(form.hours) || null, startDate: form.startDate, endDate: form.endDate }),
    });

    const save = async () => {
        if (free && !form.occasion.trim()) { setError("Écrivez l'occasion"); return; }
        if (people.some(p => !p.printed.trim())) { setError('Écrivez le nom de chaque stagiaire'); return; }
        const missing = people.find(p => !p.gender);
        if (missing) { setError(`Choisissez Mme ou M. pour ${missing.name}`); return; }
        const wrong = fields.find(f => textProblem(f, printed[f.key]));
        if (wrong) { setError(`${wrong.label} : ${textProblem(wrong, printed[wrong.key])}`); return; }
        setError('');
        setSaving(true);
        try {
            setIssued((await certificatesService.issue({
                ...form,
                trainingName: free ? form.occasion : form.trainingName,
                // Only the texts that are printed and differ from those of the centre
                texts: { ...Object.fromEntries(fields.filter(f => printed[f.key].trim() !== centre[f.key]).map(f => [f.key, printed[f.key]])), ...changedStyles(printed, centre) },
                people: people.map(p => ({ studentId: p.studentId, inscriptionId: p.inscriptionId, name: p.printed, gender: p.gender, mention: form.type === 'SUCCESS' ? p.mention : '' })),
            })).map(c => ({ ...c, image })));
            onIssued();
        } catch (e: any) {
            setError(e?.response?.data?.message || "Échec de l'enregistrement");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="!mt-0 sheet fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 phone:p-2">
            <div role="dialog" aria-label="Délivrer des attestations" className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[94vh] flex flex-col">
                <div className="flex items-center justify-between gap-3 px-6 phone:px-4 py-4 border-b">
                    <h2 className="text-lg font-bold text-gray-900">{trainees.length === 1 ? `Attestation de ${trainees[0].name}` : `${trainees.length} attestations · ${trainees[0].category}`}</h2>
                    <button onClick={onClose} aria-label="Fermer" className="text-gray-500 hover:text-gray-700"><X size={22} /></button>
                </div>

                {issued ? (
                    <IssuedPanel issued={issued} logo={logo} onClose={onClose} />
                ) : (
                    <div className="overflow-y-auto p-6 phone:p-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-6">
                        <div className="space-y-4">
                            <div>
                                <p className={`${LABEL} mb-1`}>Langue de l&apos;attestation</p>
                                <LanguagePicker value={language} onChange={setLanguage} />
                            </div>
                            {!student && <div className="grid grid-cols-3 gap-2">
                                {(['SUCCESS', 'PARTICIPATION', 'APPRECIATION'] as CertificateType[]).map(t => (
                                    <button key={t} type="button" aria-pressed={form.type === t} onClick={() => set({ type: t })}
                                        className={`py-2.5 px-1 rounded-lg border font-semibold phone:text-sm ${form.type === t ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`}>{TYPE_LABELS[t].fr}</button>
                                ))}
                            </div>}
                            {free ? (
                                <>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {OCCASIONS.map(o => (
                                            <button key={o.label} type="button" onClick={() => { const t = o.texts[language]; set({ occasion: t.occasion }); setTexts({ titleAppreciation: t.title, appreciationF: t.phrase, appreciationM: t.phrase }); }} className="px-3 py-1.5 rounded-full border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-50">{o.label}</button>
                                        ))}
                                    </div>
                                    <label className={LABEL}>Occasion, {inWords}<input dir={dirOf(language)} value={form.occasion} maxLength={90} onChange={e => set({ occasion: e.target.value })} className={FIELD} /></label>
                                </>
                            ) : (
                                <label className={LABEL}>Formation, {inWords}
                                    <input dir="auto" value={form.trainingName} maxLength={90} onChange={e => set({ trainingName: e.target.value })} className={FIELD} />
                                </label>
                            )}
                            <div className="grid grid-cols-2 gap-3">
                                {!free && <><label className={LABEL}>Début<input type="date" value={form.startDate} onChange={e => set({ startDate: e.target.value })} className={FIELD} /></label>
                                <label className={LABEL}>Fin<input type="date" value={form.endDate} onChange={e => set({ endDate: e.target.value })} className={FIELD} /></label>
                                <label className={LABEL}>Nombre d&apos;heures<input type="number" min="1" value={form.hours} onChange={e => set({ hours: e.target.value })} className={FIELD} /></label></>}
                                <label className={LABEL}>Délivrée le<input type="date" value={form.issuedOn} onChange={e => set({ issuedOn: e.target.value })} className={FIELD} /></label>
                            </div>
                            <div>
                                <p className={LABEL}>{student ? 'Élève' : 'Stagiaire'}{people.length > 1 && 's'} (nom {inWords})</p>
                                <div className="mt-1 divide-y divide-gray-100 border border-gray-200 rounded-lg max-h-72 overflow-y-auto">
                                    {people.map((p, i) => (
                                        <div key={p.inscriptionId || p.studentId} className={`p-3 ${shown === i && people.length > 1 ? 'bg-blue-50/60' : ''}`} onFocus={() => setShown(i)}>
                                            {people.length > 1 && <p className="text-sm text-gray-600 mb-1">{p.name}</p>}
                                            <input dir="auto" aria-label={`Nom imprimé de ${p.name}`} value={p.printed} maxLength={70} onChange={e => setPerson(i, { printed: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white" />
                                            <div className="flex gap-2 mt-2">
                                                {(['F', 'M'] as Gender[]).map(g => (
                                                    <button key={g} type="button" aria-pressed={p.gender === g} onClick={() => setPerson(i, { gender: g })}
                                                        className={`px-4 py-1.5 rounded-lg border text-sm font-semibold ${p.gender === g ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-300 text-gray-700'}`}>{g === 'F' ? 'Mme' : 'M.'}</button>
                                                ))}
                                                {form.type === 'SUCCESS' && (
                                                    <select aria-label={`Mention de ${p.name}`} value={p.mention} onChange={e => setPerson(i, { mention: e.target.value })} className="flex-1 min-w-0 px-2 py-1.5 border border-gray-300 rounded-lg text-sm bg-white">
                                                        <option value="">Sans mention</option>
                                                        {Object.entries(MENTIONS).map(([k, m]) => <option key={k} value={k}>{m.fr}</option>)}
                                                    </select>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <p className={`${LABEL} mb-1`}>Image à côté du logo</p>
                                <ImagePicker images={images} value={form.imageId} none="Aucune" onChange={imageId => set({ imageId })} onAdded={i => { onImage(i); set({ imageId: i.id }); }} />
                            </div>
                            <details open className="border border-gray-200 rounded-lg">
                                <summary className="px-4 py-3 cursor-pointer font-bold text-gray-900">Titre et textes</summary>
                                <div className="px-4 pb-4 space-y-3">
                                    <p className="text-sm text-gray-600">Pour {people.length === 1 ? 'cette attestation' : 'ces attestations'} seulement. Pour toutes les suivantes, utilisez l&apos;onglet Textes.</p>
                                    <CommonStyles texts={printed} training={free ? 'Occasion' : 'Formation'} onChange={setTexts} />
                                    {fields.map(f => <CertificateTextInput key={f.key} id={`own-${f.key}`} field={f} language={language} value={printed[f.key]} original={centre[f.key]} onChange={v => setTexts({ [f.key as TextKey]: v })}
                                        style={printed[styleKeyOf(f.key)!]} originalStyle={centre[styleKeyOf(f.key)!]} onStyle={v => setTexts({ [styleKeyOf(f.key)!]: v })} />)}
                                </div>
                            </details>
                        </div>

                        <div className="space-y-4 lg:sticky lg:top-0 lg:self-start">
                            <DesignPicker ownModel={ownModel} value={form.design} onChange={design => (design === 'SCHOOL' ? onSchool() : set({ design }))} />
                            <CertificatePreview logo={logo} content={{
                                type: form.type, design: form.design,
                                ...(free ? { trainingName: form.occasion } : { trainingName: form.trainingName, hours: Number(form.hours) || null, startDate: form.startDate, endDate: form.endDate, cin: person.cin }),
                                issuedOn: form.issuedOn, studentName: person.printed, gender: person.gender || 'M', mention: person.mention, number: 'APERÇU',
                                language, texts: printed, image,
                            }} />
                            {!free && owing.length > 0 && (
                                <div className="flex gap-2 rounded-lg bg-orange-50 text-orange-900 p-3 text-sm">
                                    <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                                    <p><b>Paiement incomplet :</b> {owing.map(p => `${p.name} (reste ${dh(p.remaining)})`).join(', ')}. Vous pouvez quand même délivrer {people.length === 1 ? "l'attestation" : 'les attestations'}.</p>
                                </div>
                            )}
                            {error && <p role="alert" className="rounded-lg bg-red-50 text-red-700 p-3 text-sm">{error}</p>}
                            <button onClick={save} disabled={saving} className="w-full flex items-center justify-center gap-2 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-60">
                                {saving && <Loader2 size={18} className="animate-spin" />} {people.length === 1 ? "Délivrer l'attestation" : `Délivrer les ${people.length} attestations`}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
