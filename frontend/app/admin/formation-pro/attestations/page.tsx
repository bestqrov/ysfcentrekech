'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, Ban, ExternalLink, Loader2, Printer, Search } from 'lucide-react';
import CertificateTextsEditor from '@/components/certificates/CertificateTextsEditor';
import IssueCertificatesDialog, { Trainee } from '@/components/certificates/IssueCertificatesDialog';
import { useSchoolProfile } from '@/hooks/useSchoolProfile';
import api from '@/lib/api';
import { Certificate, certificatesService, printCertificates, TYPE_LABELS, verifyUrl } from '@/lib/certificates';
import { CertificateTexts } from '@/lib/certificateTexts';
import { groupsOfFormation, loadFormationGroups } from '@/lib/formationGroups';
import { dh } from '@/lib/installments';

const frDate = (d: string) => d.split('-').reverse().join('/');
const localDay = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const FILTER = 'px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white';

export default function AttestationsPage() {
    const { profile } = useSchoolProfile();
    const [tab, setTab] = useState<'TRAINEES' | 'REGISTER' | 'TEXTS'>('TRAINEES');
    const [trainees, setTrainees] = useState<Trainee[]>([]);
    const [certificates, setCertificates] = useState<Certificate[]>([]);
    const [texts, setTexts] = useState<Partial<CertificateTexts> | null>(null);
    const [groups, setGroups] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [formation, setFormation] = useState('');
    const [groupId, setGroupId] = useState('');
    const [selected, setSelected] = useState<string[]>([]);
    const [issuing, setIssuing] = useState<Trainee[] | null>(null);

    const load = useCallback(async () => {
        try {
            const [inscriptions, list, g, wording] = await Promise.all([api.get('/inscriptions'), certificatesService.list(), loadFormationGroups().catch(() => []), certificatesService.texts()]);
            setTrainees((inscriptions.data?.data || []).filter((i: any) => i.type === 'FORMATION').map((i: any) => ({
                inscriptionId: i.id, studentId: i.studentId, category: i.category, cin: i.student?.cin, date: localDay(i.date || i.createdAt), remaining: Number(i.remaining) || 0,
                name: `${i.student?.name || ''} ${i.student?.surname && i.student.surname !== '.' ? i.student.surname : ''}`.trim() || 'Inconnu',
            })));
            setCertificates(list);
            setGroups(g);
            setTexts(wording);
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
        certificates.filter(c => !c.revokedAt).forEach(c => map.set(c.inscriptionId, [...(map.get(c.inscriptionId) || []), c]));
        return map;
    }, [certificates]);
    const formations = useMemo(() => Array.from(new Set([...trainees, ...certificates].map(t => t.category))).sort((a, b) => a.localeCompare(b, 'fr')), [trainees, certificates]);
    const formationGroups = formation ? groupsOfFormation(groups, { name: formation }) : [];
    const members: string[] | null = groupId ? (() => { const g = groups.find(x => x.id === groupId); return g?.studentIds || g?.students?.map((s: any) => s.id) || []; })() : null;

    const q = search.trim().toLowerCase();
    const shownTrainees = trainees.filter(t => (!formation || t.category === formation) && (!members || members.includes(t.studentId)) && (!q || `${t.name} ${t.cin || ''} ${t.category}`.toLowerCase().includes(q)));
    const shownCertificates = certificates.filter(c => (!formation || c.category === formation) && (!q || `${c.studentName} ${c.number} ${c.cin || ''} ${c.trainingName}`.toLowerCase().includes(q)));
    const chosen = shownTrainees.filter(t => selected.includes(t.inscriptionId));
    const mixed = new Set(chosen.map(t => t.category)).size > 1;
    const allChosen = shownTrainees.length > 0 && chosen.length === shownTrainees.length;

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
                <p className="text-gray-600 mt-1">Délivrer, imprimer et retrouver les attestations de formation</p>
            </div>
            {error && <div role="alert" className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}

            <div className="bg-white rounded-2xl border border-gray-200">
                <div className="flex gap-6 px-5 border-b border-gray-200" role="tablist">
                    {([['TRAINEES', 'Stagiaires'], ['REGISTER', `Registre (${certificates.length})`], ['TEXTS', 'Textes']] as const).map(([id, label]) => (
                        <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`py-3.5 font-semibold border-b-2 -mb-px ${tab === id ? 'border-blue-600 text-blue-700' : 'border-transparent text-gray-600 hover:text-gray-900'}`}>{label}</button>
                    ))}
                </div>
                {/* Kept while another tab is open, so nothing typed is lost */}
                {texts && <div className={tab === 'TEXTS' ? '' : 'hidden'}><CertificateTextsEditor texts={texts} logo={profile.logo} onSaved={setTexts} /></div>}
                <div className={tab === 'TEXTS' ? 'hidden' : 'p-4 flex flex-wrap gap-3'}>
                    <div className="relative flex-1 min-w-[200px]">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                        <input value={search} onChange={e => setSearch(e.target.value)} aria-label="Rechercher" placeholder={tab === 'TRAINEES' ? 'Nom ou CIN' : 'Nom, numéro ou CIN'} className={`${FILTER} w-full pl-9`} />
                    </div>
                    <select value={formation} aria-label="Formation" onChange={e => { setFormation(e.target.value); setGroupId(''); }} className={`${FILTER} phone:w-full`}>
                        <option value="">Toutes les formations</option>
                        {formations.map(f => <option key={f}>{f}</option>)}
                    </select>
                    {tab === 'TRAINEES' && formationGroups.length > 0 && (
                        <select value={groupId} aria-label="Groupe" onChange={e => setGroupId(e.target.value)} className={`${FILTER} phone:w-full`}>
                            <option value="">Tous les groupes</option>
                            {formationGroups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                        </select>
                    )}
                </div>
                {tab === 'TRAINEES' && chosen.length > 0 && (
                    <div className="mx-4 mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-blue-50 px-4 py-3">
                        <p className="text-sm text-blue-900"><b>{chosen.length} sélectionné{chosen.length > 1 ? 's' : ''}</b>{mixed && '. Choisissez une seule formation à la fois.'}</p>
                        <button disabled={mixed} onClick={() => setIssuing(chosen)} className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-50">Préparer les attestations</button>
                    </div>
                )}

                {tab === 'TEXTS' && !loading ? null : loading ? <div className="flex justify-center py-16 text-gray-500"><Loader2 className="animate-spin" /></div> : (
                    <div className="overflow-x-auto">
                        {tab === 'TRAINEES' ? (
                            <table className="table-cards w-full text-sm">
                                <thead className="bg-gray-50 text-gray-600 text-left">
                                    <tr>
                                        <th className="pl-5 pr-2 py-3 w-10"><input type="checkbox" aria-label="Tout sélectionner" checked={allChosen} onChange={() => setSelected(allChosen ? [] : shownTrainees.map(t => t.inscriptionId))} /></th>
                                        <th className="px-4 py-3 font-semibold">Stagiaire</th><th className="px-4 py-3 font-semibold">Formation</th><th className="px-4 py-3 font-semibold">Paiement</th><th className="px-4 py-3 font-semibold">Délivrées</th><th className="px-4 py-3" />
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {!shownTrainees.length && <tr><td colSpan={6} className="px-4 py-12 text-center text-gray-500">Aucun stagiaire</td></tr>}
                                    {shownTrainees.map(t => (
                                        <tr key={t.inscriptionId} className="hover:bg-gray-50">
                                            <td data-label="Sélectionner" className="pl-5 pr-2 py-3"><input type="checkbox" aria-label={`Sélectionner ${t.name}`} checked={selected.includes(t.inscriptionId)} onChange={() => toggle(t.inscriptionId)} /></td>
                                            <td data-title className="px-4 py-3 font-semibold text-gray-900">{t.name}</td>
                                            <td data-label="Formation" className="px-4 py-3 text-gray-600">{t.category}</td>
                                            <td data-label="Paiement" className={`px-4 py-3 font-medium whitespace-nowrap ${t.remaining > 0 ? 'text-orange-700' : 'text-green-700'}`}>{t.remaining > 0 ? `Reste ${dh(t.remaining)}` : 'Payé'}</td>
                                            <td data-label="Délivrées" className="px-4 py-3 text-gray-600">{active.get(t.inscriptionId)?.map(c => TYPE_LABELS[c.type].fr).join(', ') || 'Aucune'}</td>
                                            <td className="px-4 py-3 text-right"><button onClick={() => setIssuing([t])} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold"><Award size={16} /> Attestation</button></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : (
                            <table className="table-cards w-full text-sm">
                                <thead className="bg-gray-50 text-gray-600 text-left">
                                    <tr><th className="px-5 py-3 font-semibold">Numéro</th><th className="px-4 py-3 font-semibold">Nom imprimé</th><th className="px-4 py-3 font-semibold">Formation</th><th className="px-4 py-3 font-semibold">Type</th><th className="px-4 py-3 font-semibold">Date</th><th className="px-4 py-3" /></tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {!shownCertificates.length && <tr><td colSpan={6} className="px-4 py-12 text-center text-gray-500">Aucune attestation</td></tr>}
                                    {shownCertificates.map(c => (
                                        <tr key={c.id} className="hover:bg-gray-50">
                                            <td data-title className={`px-5 py-3 font-semibold whitespace-nowrap ${c.revokedAt ? 'line-through text-gray-500' : 'text-gray-900'}`}>{c.number}</td>
                                            <td data-label="Nom" className="px-4 py-3 text-gray-900"><bdi>{c.studentName}</bdi></td>
                                            <td data-label="Formation" className="px-4 py-3 text-gray-600">{c.category}</td>
                                            <td data-label="Type" className="px-4 py-3 text-gray-600">{TYPE_LABELS[c.type].fr}</td>
                                            <td data-label="Date" className="px-4 py-3 text-gray-600 whitespace-nowrap">{frDate(c.issuedOn)}{c.issuedByName && <span className="block text-xs text-gray-500">par {c.issuedByName}</span>}</td>
                                            <td className="px-4 py-3">
                                                <div className="flex justify-end items-center gap-1">
                                                    {c.revokedAt ? <span className="font-semibold text-red-700">Annulée</span> : (
                                                        <>
                                                            <button onClick={() => printCertificates([c], profile.logo)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-blue-700 hover:bg-blue-50 font-semibold"><Printer size={16} /> Imprimer</button>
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
            {issuing && <IssueCertificatesDialog trainees={issuing} known={certificates} texts={texts || {}} logo={profile.logo} onIssued={() => { setSelected([]); load(); }} onClose={() => setIssuing(null)} />}
        </div>
    );
}
