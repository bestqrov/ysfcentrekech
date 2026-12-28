'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, Ban, ExternalLink, Loader2, Printer, Search } from 'lucide-react';
import ImageLibrary from '@/components/certificates/ImageLibrary';
import CertificateTextsEditor from '@/components/certificates/CertificateTextsEditor';
import IssueCertificatesDialog, { Trainee } from '@/components/certificates/IssueCertificatesDialog';
import SchoolCertificateDialog from '@/components/certificates/SchoolCertificateDialog';
import { useSchoolProfile } from '@/hooks/useSchoolProfile';
import api from '@/lib/api';
import { Certificate, certificatesService, printCertificates, TYPE_LABELS, verifyUrl } from '@/lib/certificates';
import { CertificateDesign } from '@/lib/certificateDesigns';
import { CertificateImage, imagesService, withImages } from '@/lib/certificateImages';
import { AllTexts, LANGUAGES } from '@/lib/certificateTexts';
import { groupsOfFormation } from '@/lib/formationGroups';
import { dh } from '@/lib/installments';
import { groupsService } from '@/lib/services/groups';

const frDate = (d: string) => d.split('-').reverse().join('/');
const localDay = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fullName = (s: any) => `${s?.name || ''} ${s?.surname && s.surname !== '.' ? s.surname : ''}`.trim() || 'Inconnu';
const idOf = (t: Trainee) => t.inscriptionId || t.studentId;
const FILTER = 'px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white';

export default function AttestationsPage() {
    const { profile } = useSchoolProfile();
    const [tab, setTab] = useState<'TRAINEES' | 'STUDENTS' | 'SCHOOL' | 'REGISTER' | 'TEXTS' | 'IMAGES'>('TRAINEES');
    const [trainees, setTrainees] = useState<Trainee[]>([]);
    const [students, setStudents] = useState<(Trainee & { level: string; training: string })[]>([]);
    const [level, setLevel] = useState('');
    const [certificates, setCertificates] = useState<Certificate[]>([]);
    const [texts, setTexts] = useState<AllTexts | null>(null);
    const [images, setImages] = useState<CertificateImage[]>([]);
    const [groups, setGroups] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [formation, setFormation] = useState('');
    const [groupId, setGroupId] = useState('');
    const [selected, setSelected] = useState<string[]>([]);
    const [issuing, setIssuingPeople] = useState<Trainee[] | null>(null);
    const [model, setModel] = useState<CertificateDesign | null>(null); // chosen in the window; null = the one of the tab
    const setIssuing = (list: Trainee[] | null) => { setModel(null); setIssuingPeople(list); };

    const load = useCallback(async () => {
        try {
            const [inscriptions, list, g, wording, everyone, pictures] = await Promise.all([api.get('/inscriptions'), certificatesService.list(), groupsService.getAll().catch(() => []), certificatesService.texts(), api.get('/students'), imagesService.list()]);
            setTrainees((inscriptions.data?.data || []).filter((i: any) => i.type === 'FORMATION').map((i: any) => ({
                inscriptionId: i.id, studentId: i.studentId, category: i.category, cin: i.student?.cin, date: localDay(i.date || i.createdAt), remaining: Number(i.remaining) || 0,
                name: fullName(i.student),
            })));
            setStudents((everyone.data?.data || []).map((s: any) => ({
                inscriptionId: '', studentId: s.id, category: 'Appréciation', cin: s.cin, date: '', remaining: 0, name: fullName(s), level: [s.schoolLevel, s.schoolYear].filter(Boolean).join(' · '),
                training: (s.inscriptions || []).find((i: any) => i.type === 'FORMATION')?.category || '',
            })));
            setCertificates(list);
            setGroups(g || []);
            setTexts(wording);
            setImages(pictures);
            setError('');
        } catch (e: any) {
            setError(e?.response?.data?.message || 'Impossible de charger les attestations');
        } finally {
            setLoading(false);
        }
    }, []);
    useEffect(() => { load(); }, [load]);

    const active = useMemo(() => {
        const map = new Map<string, Certificate[]>();
        certificates.filter(c => !c.revokedAt).forEach(c => { const id = c.inscriptionId || c.studentId; map.set(id, [...(map.get(id) || []), c]); });
        return map;
    }, [certificates]);
    const formations = useMemo(() => Array.from(new Set([...trainees, ...certificates].map(t => t.category))).sort((a, b) => a.localeCompare(b, 'fr')), [trainees, certificates]);
    const formationGroups = formation ? groupsOfFormation(groups, { name: formation }) : [];
    const members: string[] | null = groupId ? (() => { const g = groups.find(x => x.id === groupId); return g?.studentIds || g?.students?.map((s: any) => s.id) || []; })() : null;

    const q = search.trim().toLowerCase();
    const shownTrainees = trainees.filter(t => (!formation || t.category === formation) && (!members || members.includes(t.studentId)) && (!q || `${t.name} ${t.cin || ''} ${t.category}`.toLowerCase().includes(q)));
    const shownCertificates = certificates.filter(c => (!formation || c.category === formation) && (!q || `${c.studentName} ${c.number} ${c.cin || ''} ${c.trainingName}`.toLowerCase().includes(q)));
    const shownStudents = students.filter(s => (!level || s.level === level) && (!members || members.includes(s.studentId)) && (!q || `${s.name} ${s.cin || ''}`.toLowerCase().includes(q)));
    const levels = Array.from(new Set(students.map(s => s.level).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'fr'));
    // The model belongs to YOUMED: its logo is part of the drawing
    const ownModel = /youmed/i.test(profile.schoolName);
    const school = tab === 'SCHOOL';
    const people = tab === 'STUDENTS' || school;
    const schoolWindow = model ? model === 'SCHOOL' : school;
    // Each person once, with the training they follow
    const schoolPeople = (issuing || []).filter((t, i, all) => all.findIndex(x => x.studentId === t.studentId) === i)
        .map(t => ({ studentId: t.studentId, name: t.name, training: t.inscriptionId ? t.category : students.find(s => s.studentId === t.studentId)?.training || '' }));
    const rows: Trainee[] = people ? shownStudents : shownTrainees;
    const chosen = rows.filter(t => selected.includes(idOf(t)));
    const mixed = new Set(chosen.map(t => t.category)).size > 1;
    const allChosen = rows.length > 0 && chosen.length === rows.length;

    const toggle = (id: string) => setSelected(list => (list.includes(id) ? list.filter(x => x !== id) : [...list, id]));
    const revoke = async (c: Certificate) => {
        if (!window.confirm(`Annuler l'attestation ${c.number} de ${c.studentName} ?\n\nLa page de vérification la montrera comme annulée. C'est définitif.`)) return;
        try {
            await certificatesService.revoke(c.id);
            await load();
        } catch (e: any) {
            setError(e?.response?.data?.message || "Échec de l'annulation");
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Attestations</h1>
                <p className="text-gray-600 mt-1">Formations, prix et fêtes : délivrer, imprimer et retrouver les attestations</p>
            </div>
            {error && <div role="alert" className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}

            <div className="bg-white rounded-2xl border border-gray-200">
                <div className="flex gap-6 phone:gap-4 px-5 phone:px-3 overflow-x-auto border-b border-gray-200" role="tablist">
                    {([['TRAINEES', 'Stagiaires'], ['STUDENTS', 'Élèves'], ...(ownModel ? [['SCHOOL', "Modèle de l'école"] as const] : []), ['REGISTER', `Registre (${certificates.length})`], ['TEXTS', 'Textes'], ['IMAGES', 'Images']] as const).map(([id, label]) => (
                        <button key={id} role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setSelected([]); setGroupId(''); }} className={`py-3.5 whitespace-nowrap font-semibold border-b-2 -mb-px ${tab === id ? 'border-blue-600 text-blue-700' : 'border-transparent text-gray-600 hover:text-gray-900'}`}>{label}</button>
                    ))}
                </div>
                {/* Kept while another tab is open, so nothing typed is lost */}
                {texts && <div className={tab === 'TEXTS' ? '' : 'hidden'}><CertificateTextsEditor ownModel={ownModel} texts={texts} logo={profile.logo} onSaved={setTexts} /></div>}
                {tab === 'IMAGES' && !loading && <ImageLibrary images={images} onAdded={i => setImages(list => [...list, i])} onChanged={async () => setImages(await imagesService.list())} />}
                <div className={tab === 'TEXTS' || tab === 'IMAGES' ? 'hidden' : 'p-4 flex flex-wrap gap-3'}>
                    <div className="relative flex-1 min-w-[200px]">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                        <input value={search} onChange={e => setSearch(e.target.value)} aria-label="Rechercher" placeholder={tab === 'REGISTER' ? 'Nom, numéro ou CIN' : 'Nom ou CIN'} className={`${FILTER} w-full pl-9`} />
                    </div>
                    {people && groups.length > 0 && (
                        <select value={groupId} aria-label="Groupe" onChange={e => setGroupId(e.target.value)} className={`${FILTER} phone:w-full`}>
                            <option value="">Tous les groupes</option>
                            {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                        </select>
                    )}
                    {people ? (
                        <select value={level} aria-label="Niveau" onChange={e => setLevel(e.target.value)} className={`${FILTER} phone:w-full`}>
                            <option value="">Tous les niveaux</option>
                            {levels.map(l => <option key={l}>{l}</option>)}
                        </select>
                    ) : <select value={formation} aria-label="Formation" onChange={e => { setFormation(e.target.value); setGroupId(''); }} className={`${FILTER} phone:w-full`}>
                        <option value="">Toutes les formations</option>
                        {formations.map(f => <option key={f}>{f}</option>)}
                    </select>}
                    {tab === 'TRAINEES' && formationGroups.length > 0 && (
                        <select value={groupId} aria-label="Groupe" onChange={e => setGroupId(e.target.value)} className={`${FILTER} phone:w-full`}>
                            <option value="">Tous les groupes</option>
                            {formationGroups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                        </select>
                    )}
                </div>
                {school && <p className="px-4 pb-4 text-sm text-gray-600">Le modèle de l&apos;école. Choisissez un élève, un stagiaire ou tout un groupe : le nom, le test, la ville et la date se remplissent automatiquement.</p>}
                {(tab === 'TRAINEES' || people) && chosen.length > 0 && (
                    <div className="mx-4 mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-blue-50 px-4 py-3">
                        <p className="text-sm text-blue-900"><b>{chosen.length} sélectionné{chosen.length > 1 ? 's' : ''}</b>{mixed && '. Choisissez une seule formation à la fois.'}</p>
                        <button disabled={mixed} onClick={() => setIssuing(chosen)} className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-50">Préparer les attestations</button>
                    </div>
                )}

                {(tab === 'TEXTS' || tab === 'IMAGES') && !loading ? null : loading ? <div className="flex justify-center py-16 text-gray-500"><Loader2 className="animate-spin" /></div> : (
                    <div className="overflow-x-auto">
                        {tab !== 'REGISTER' ? (
                            <table className="table-cards w-full text-sm">
                                <thead className="bg-gray-50 text-gray-600 text-left">
                                    <tr>
                                        <th className="pl-5 pr-2 py-3 w-10"><input type="checkbox" aria-label="Tout sélectionner" checked={allChosen} onChange={() => setSelected(allChosen ? [] : rows.map(idOf))} /></th>
                                        <th className="px-4 py-3 font-semibold">{people ? 'Élève' : 'Stagiaire'}</th><th className="px-4 py-3 font-semibold">{people ? 'Niveau' : 'Formation'}</th>{!people && <th className="px-4 py-3 font-semibold">Paiement</th>}<th className="px-4 py-3 font-semibold">Délivrées</th><th className="px-4 py-3" />
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {!rows.length && <tr><td colSpan={6} className="px-4 py-12 text-center text-gray-500">{people ? 'Aucun élève' : 'Aucun stagiaire'}</td></tr>}
                                    {rows.map(t => (
                                        <tr key={idOf(t)} className="hover:bg-gray-50">
                                            <td data-label="Sélectionner" className="pl-5 pr-2 py-3"><input type="checkbox" aria-label={`Sélectionner ${t.name}`} checked={selected.includes(idOf(t))} onChange={() => toggle(idOf(t))} /></td>
                                            <td data-title className="px-4 py-3 font-semibold text-gray-900">{t.name}</td>
                                            <td data-label={people ? 'Niveau' : 'Formation'} className="px-4 py-3 text-gray-600">{people ? (t as (typeof students)[number]).level || 'Non précisé' : t.category}</td>
                                            {!people && <td data-label="Paiement" className={`px-4 py-3 font-medium whitespace-nowrap ${t.remaining > 0 ? 'text-orange-700' : 'text-green-700'}`}>{t.remaining > 0 ? `Reste ${dh(t.remaining)}` : 'Payé'}</td>}
                                            <td data-label="Délivrées" className="px-4 py-3 text-gray-600"><span>{[...(t.inscriptionId ? active.get(t.inscriptionId) || [] : []), ...(active.get(t.studentId) || [])].map((c, i) => <span key={c.id}>{i > 0 && ', '}{c.type === 'APPRECIATION' || c.type === 'TEST' ? <bdi>{c.trainingName}</bdi> : TYPE_LABELS[c.type].fr}</span>)}{!active.get(t.inscriptionId) && !active.get(t.studentId) && 'Aucune'}</span></td>
                                            <td className="px-4 py-3 text-right"><button onClick={() => setIssuing([t])} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold"><Award size={16} /> Attestation</button></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : (
                            <table className="table-cards w-full text-sm">
                                <thead className="bg-gray-50 text-gray-600 text-left">
                                    <tr><th className="px-5 py-3 font-semibold">Numéro</th><th className="px-4 py-3 font-semibold">Nom imprimé</th><th className="px-4 py-3 font-semibold">Formation ou occasion</th><th className="px-4 py-3 font-semibold">Type</th><th className="px-4 py-3 font-semibold">Date</th><th className="px-4 py-3" /></tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {!shownCertificates.length && <tr><td colSpan={6} className="px-4 py-12 text-center text-gray-500">Aucune attestation</td></tr>}
                                    {shownCertificates.map(c => (
                                        <tr key={c.id} className="hover:bg-gray-50">
                                            <td data-title className={`px-5 py-3 font-semibold whitespace-nowrap ${c.revokedAt ? 'line-through text-gray-500' : 'text-gray-900'}`}>{c.number}</td>
                                            <td data-label="Nom" className="px-4 py-3 text-gray-900"><bdi>{c.studentName}</bdi></td>
                                            <td data-label="Formation" className="px-4 py-3 text-gray-600"><bdi>{c.type === 'APPRECIATION' || c.type === 'TEST' ? c.trainingName : c.category}</bdi></td>
                                            <td data-label="Type" className="px-4 py-3 text-gray-600">{TYPE_LABELS[c.type].fr}{c.language && c.language !== 'AR' && `, ${LANGUAGES[c.language].inWords}`}</td>
                                            <td data-label="Date" className="px-4 py-3 text-gray-600 whitespace-nowrap">{frDate(c.issuedOn)}{c.issuedByName && <span className="block text-xs text-gray-500">par {c.issuedByName}</span>}</td>
                                            <td className="px-4 py-3">
                                                <div className="flex justify-end items-center gap-1">
                                                    {c.revokedAt ? <span className="font-semibold text-red-700">Annulée</span> : (
                                                        <>
                                                            <button onClick={() => printCertificates(withImages([c], images), profile.logo)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-blue-700 hover:bg-blue-50 font-semibold"><Printer size={16} /> Imprimer</button>
                                                            <button onClick={() => revoke(c)} title="Annuler l'attestation" aria-label={`Annuler l'attestation ${c.number}`} className="p-2.5 rounded-lg text-red-700 hover:bg-red-50"><Ban size={16} /></button>
                                                        </>
                                                    )}
                                                    <a href={verifyUrl(c.token)} target="_blank" rel="noopener noreferrer" title="Page de vérification" aria-label={`Page de vérification de ${c.number}`} className="p-2.5 rounded-lg text-gray-600 hover:bg-gray-100"><ExternalLink size={16} /></a>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                )}
            </div>
            {issuing && texts && schoolWindow && (
                <SchoolCertificateDialog key="school" students={schoolPeople} onDesign={setModel} known={certificates} texts={texts} images={images} onImage={i => setImages(list => [...list, i])} city={profile.city} logo={profile.logo} onIssued={() => { setSelected([]); load(); }} onClose={() => setIssuing(null)} />
            )}
            {issuing && texts && !schoolWindow && <IssueCertificatesDialog ownModel={ownModel} design={model} onSchool={() => setModel('SCHOOL')} trainees={issuing} known={certificates} texts={texts} images={images} onImage={i => setImages(list => [...list, i])} logo={profile.logo} onIssued={() => { setSelected([]); load(); }} onClose={() => setIssuing(null)} />}
        </div>
    );
}
