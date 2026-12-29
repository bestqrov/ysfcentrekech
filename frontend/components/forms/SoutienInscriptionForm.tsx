'use client';
import PhotoPicker from '@/components/cards/PhotoPicker';
import ShareProfileButton from '@/components/profile/ShareProfileButton';

import { useSchoolProfile } from '@/hooks/useSchoolProfile';
import { ALL_LEVELS, normalizeLevel, mapPricingLevel, levelDetail, CLASS_OPTIONS, classesOfPricingLevel } from '@/lib/levels';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import api from '@/lib/api';
import Button from '@/components/Button';
import Input from '@/components/Input';
import { printSoutienReceipt, type SoutienReceiptData } from '@/lib/printSoutienReceipt';
import { receiptNumberOf } from '@/lib/receiptNumber';
import { splitPack, packLabel, chargeFor } from '@/lib/pack';
import { Dossier, dossierName, existingFrom, findDossiers } from '@/lib/dossier';
import {
    Save,
    Printer,
    User,
    MapPin,
    Users,
    CreditCard,
    GraduationCap,
    BookOpen,
    Calculator,
    ShoppingCart,
    CheckCircle,
    Package
} from 'lucide-react';

interface SoutienInscriptionFormProps {
    onSuccess?: () => void;
    onSuccessRedirect?: string;
    /** SOUTIEN (default) or COMMUNICATION (language courses, client request) */
    department?: 'SOUTIEN' | 'COMMUNICATION';
}

const levelKeySuffix = (raw: string) =>
    normalizeLevel(raw).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

export default function SoutienInscriptionForm({ onSuccess, onSuccessRedirect, department = 'SOUTIEN' }: SoutienInscriptionFormProps) {
    const isCom = department === 'COMMUNICATION';
    const { profile: schoolProfile } = useSchoolProfile();
    const router = useRouter();
    const { user } = useAuthStore();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [registrationSuccess, setRegistrationSuccess] = useState(false);
    const [lastRegisteredStudent, setLastRegisteredStudent] = useState<any>(null);
    const [showSuccessModal, setShowSuccessModal] = useState(false);

    const [formData, setFormData] = useState({
        name: '',
        surname: '',
        birthDate: '',
        birthPlace: '',
        fatherName: '',
        motherName: '',
        cin: '',
        address: '',
        phone: '',
        parentName: '',
        parentPhone: '',
        parentRelation: '',
        schoolLevel: '',
        schoolYear: '', // class: CP… (Primaire), 1 ASC… (Collège), Tronc Commun… (Lycée)
        currentSchool: '',
    });

    const [subjects, setSubjects] = useState<Record<string, number>>({});
    const [photo, setPhoto] = useState<string | null>(null); // printed on the student card

    // Student who already has a dossier: it is completed instead of making a second one
    const [dossier, setDossier] = useState<Dossier | null>(null);
    const [suggestions, setSuggestions] = useState<Dossier[]>([]);
    useEffect(() => {
        if (dossier) { setSuggestions([]); return; }
        const { name, surname, phone, parentPhone } = formData;
        if (!name.trim() || !surname.trim()) { setSuggestions([]); return; }
        let current = true;
        const timer = setTimeout(() => {
            findDossiers({ name, surname, phone, parentPhone }).then(l => { if (current) setSuggestions(l); }).catch(() => { });
        }, 500);
        return () => { current = false; clearTimeout(timer); };
    }, [dossier, formData.name, formData.surname, formData.phone, formData.parentPhone]);

    const [typedFee, setTypedFee] = useState(100);
    // Already registered: no registration fee. The typed fee comes back when it is unticked.
    const [alreadyRegistered, setAlreadyRegistered] = useState(false);
    const inscriptionFee = alreadyRegistered ? 0 : typedFee;

    // Pack: one price for all the chosen subjects
    const [packMode, setPackMode] = useState(false);
    const [packPriceText, setPackPriceText] = useState('');
    const packPrice = Math.max(0, Math.round((parseFloat(packPriceText) || 0) * 100) / 100);
    // What each subject really costs the student per month
    const billedSubjects = packMode ? splitPack(subjects, packPrice) : subjects;

    // Dynamic subjects list from backend (price is now ignored/manual)
    const [availableSubjectsByLevel, setAvailableSubjectsByLevel] = useState<Record<string, Array<{ key: string, label: string, category: string, price: number, subject?: string, years?: string[], baseKey?: string }>>>({});

    useEffect(() => {
        const fetchSubjects = async () => {
            try {
                const response = await api.get('/pricing');
                if (response.data.success) {
                    const pricingData = response.data.data;
                    const newSubjects: Record<string, Array<{ key: string, label: string, category: string, price: number, subject?: string, years?: string[], baseKey?: string }>> = {};

                    console.log("Pricing API response:", response.data);
                    pricingData.forEach((item: any) => {
                        // Soutien registration also offers the Communication languages of the level
                        // (client request); the Communication form offers only them
                        const comItem = item.category === 'COMMUNICATION';
                        if (item.category !== department && !(department === 'SOUTIEN' && comItem)) return;

                        // Map the Prix page level (e.g. "LYCÉE", "PRIMAIRE (CP-CE1-CE2)",
                        // "1ère BAC", "DIVERS") to the form's level codes.
                        const levelRaw = String(item.level || '');
                        const level = mapPricingLevel(levelRaw);

                        if (!newSubjects[level]) {
                            newSubjects[level] = [];
                        }

                        // Normalize key (kept as the plain subject slug: tuitions match on it)
                        let key = item.subject
                            .toLowerCase()
                            .normalize("NFD")
                            .replace(/[\u0300-\u036f]/g, "")
                            .replace(/\s+/g, '_');
                        // Communication keys are prefixed so they never mix with Soutien subjects
                        if (comItem) key = `com_${key}`;

                        // Show the sub-level when the Prix level is more specific than the code
                        const detail = levelDetail(levelRaw, level);
                        const label = detail ? `${item.subject} (${detail})` : item.subject;

                        // Same subject twice in one level (e.g. "COLLÈGE" and "2 ASC"): keep keys unique on
                        // screen; the plain key is saved (see handleSubmit) so groups and fees still match
                        const baseKey = key;
                        if (newSubjects[level].some(s => s.key === key)) {
                            key = `${key}_${levelKeySuffix(levelRaw)}`;
                        }

                        // Determine category for UI grouping
                        let category = 'other';
                        const lowerSub = item.subject.toLowerCase();
                        if (comItem) {
                            category = 'communication';
                        } else if (['maths', 'physique', 'svt', 'sciences'].some(s => lowerSub.includes(s))) {
                            category = 'scientific';
                        } else if (['francais', 'anglais', 'arabe', 'espagnole', 'allemande'].some(s => lowerSub.includes(s))) {
                            category = 'language';
                        }

                        newSubjects[level].push({
                            key: key,
                            label: label,
                            category: category,
                            price: item.price || 0,
                            subject: item.subject,
                            baseKey,
                            // Price reserved for some classes ("CE1", "2 ASC", "1ère BAC"…), [] = every class
                            years: CLASS_OPTIONS[level] ? classesOfPricingLevel(levelRaw) : [],
                        });
                    });
                    console.log("Processed Subjects:", newSubjects);
                    setAvailableSubjectsByLevel(newSubjects);
                }
            } catch (error) {
                console.error("Failed to fetch subjects:", error);
            }
        };

        fetchSubjects();
    }, []);

    // Subjects for the chosen level, plus "DIVERS" subjects offered to every level
    const getAvailableSubjects = (level = formData.schoolLevel, year = formData.schoolYear) => {
        if (!level) return [];
        let list = availableSubjectsByLevel[level] || [];
        // Primaire / Collège / Lycée: prices of the chosen class; a class's own price replaces the general one
        if (CLASS_OPTIONS[level] && year) {
            const forYear = (s: { years?: string[] }) => !!s.years?.includes(year);
            const own = new Set(list.filter(forYear).map(s => normalizeLevel(s.subject || '')));
            list = list.filter(s => s.years?.length ? forYear(s) : !own.has(normalizeLevel(s.subject || '')));
        }
        return [
            ...list,
            ...(availableSubjectsByLevel[ALL_LEVELS] || []),
        ];
    };

    const getSelectedSubjects = () => {
        const level = formData.schoolLevel;
        if (!level) return [];

        return Object.entries(billedSubjects)
            .map(([key, price]) => {
                const subjectInfo = getAvailableSubjects().find(s => s.key === key);
                return {
                    key,
                    name: subjectInfo ? (subjectInfo.category === 'communication' && !isCom ? `Communication · ${subjectInfo.label}` : subjectInfo.label) : key.replace('_', ' ').toUpperCase(),
                    price: price
                };
            });
    };

    const calculateSubjectsTotal = () => {
        if (packMode) return Object.keys(subjects).length ? packPrice : 0;
        return Object.values(subjects).reduce((total, price) => total + price, 0);
    };

    // Existing dossier: what was already paid this month is not asked again
    const calculateDue = () => dossier ? chargeFor(subjectsToSave(), dossier.paidThisMonth, packMode) : calculateSubjectsTotal();

    const calculateTotal = () => {
        return inscriptionFee + calculateDue();
    };

    const openDossier = (d: Dossier) => {
        const level = d.schoolLevel || '', year = d.schoolYear || '';
        setFormData(prev => {
            const next: any = { ...prev };
            for (const k of Object.keys(prev)) if ((d as any)[k]) next[k] = (d as any)[k];
            if (d.surname === '.') next.surname = prev.surname;
            return { ...next, schoolLevel: level, schoolYear: year };
        });
        // Its subjects are already ticked, at the student's own prices
        const list = getAvailableSubjects(level, year);
        const own: Record<string, number> = {};
        for (const [key, value] of Object.entries(d.subjects || {})) {
            if (!value || (isCom && !key.startsWith('com_'))) continue;
            const item = list.find(s => s.key === key) || list.find(s => s.baseKey === key);
            own[item?.key || key] = typeof value === 'number' ? value : item?.price || 0;
        }
        setSubjects(own);
        setPackMode(false);
        setAlreadyRegistered(true);
        setError('');
        setDossier(d);
    };

    const closeDossier = () => {
        setDossier(null);
        setSubjects({});
        setAlreadyRegistered(false);
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubjectChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, checked } = e.target;
        setSubjects((prev) => {
            if (checked) {
                // Find default price
                let defaultPrice = 0;
                const subject = getAvailableSubjects().find(s => s.key === name);
                if (subject) defaultPrice = subject.price;
                return { ...prev, [name]: defaultPrice };
            } else {
                const { [name]: removed, ...rest } = prev;
                return rest;
            }
        });
    };

    const handlePriceChange = (subjectKey: string, price: string) => {
        const value = parseFloat(price);
        setSubjects((prev) => ({
            ...prev,
            [subjectKey]: isNaN(value) ? 0 : value
        }));
    };

    const handlePrint = () => {
        if (!lastRegisteredStudent) return;
        // Soutien subjects + Communication languages: one "Reçu mixte" with the global total
        const dossierItems: { description: string; amount: number }[] | undefined = lastRegisteredStudent.items;
        const names: string[] = (lastRegisteredStudent.subjects || []).map((s: any) => String(s.name || ''));
        const isMixed = !isCom && names.some(n => n.startsWith('Communication · ')) && names.some(n => !n.startsWith('Communication · '));

        const profile: any = schoolProfile;

        // Printed directly in A5 with the full YouMed design (client request)
        printSoutienReceipt(
            {
                receiptTitle: isCom ? 'Reçu de Communication' : isMixed ? 'Reçu Mixte' : 'Reçu de Soutien',
                receiptNumber: receiptNumberOf(lastRegisteredStudent),
                date: new Date().toISOString(),
                issuedTo: `${lastRegisteredStudent.name} ${lastRegisteredStudent.surname}`.trim(),
                paymentMethod: 'Cash',
                items: dossierItems || [
                    // Déjà inscrit: no registration line on the receipt
                    ...(Number(lastRegisteredStudent.inscriptionFee) > 0 ? [{ description: isCom ? 'Inscription Communication' : isMixed ? 'Inscription (Soutien + Communication)' : 'Inscription Soutien', amount: Number(lastRegisteredStudent.inscriptionFee) }] : []),
                    ...(lastRegisteredStudent.pack
                        ? [{ description: packLabel(names), amount: Number(lastRegisteredStudent.subjectsTotal) || 0 }]
                        : (lastRegisteredStudent.subjects || []).map((sub: any) => ({
                            description: sub.name,
                            amount: Number(sub.price) || 0,
                        }))),
                ],
                totalAmount: Number(lastRegisteredStudent.total) || 0,
            } as SoutienReceiptData,
            {
                schoolName: profile.schoolName,
                address: profile.address,
                city: profile.city,
                phone: profile.phone,
                logo: profile.logo || profile.logoUrl || null,
            },
            'a5'
        );
    };

    // Saved under the subject's plain key (e.g. "maths", "com_anglaise"), the key groups and
    // monthly fees use, unless the student took two prices of the same subject.
    const subjectsToSave = () => {
        const all = Object.values(availableSubjectsByLevel).flat();
        const out: Record<string, number> = {};
        Object.entries(billedSubjects).forEach(([k, price]) => {
            const base = all.find(s => s.key === k)?.baseKey || k;
            out[base in out || (base !== k && base in subjects) ? k : base] = price;
        });
        return out;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (packMode && (Object.keys(subjects).length < 2 || packPrice <= 0)) {
            setError(packPrice <= 0 ? 'Entrez le prix du pack.' : 'Un pack contient au moins deux matières.');
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }
        if (dossier && !Object.keys(subjects).length) {
            setError('Choisissez au moins une matière.');
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }
        setLoading(true);
        setError('');
        setRegistrationSuccess(false);

        try {
            const response = await api.post(dossier ? `/students/${dossier.id}/enroll` : '/students', {
                ...formData,
                fatherName: formData.parentName,
                department,
                ...(photo ? { photo } : {}),
                subjects: subjectsToSave(),
                inscriptionFee: inscriptionFee,
                ...(packMode ? { pack: true } : {}),
                amountPaid: total,
            });

            const created = response.data?.data;
            setLastRegisteredStudent({
                id: created?.id,
                receiptRef: created?.receiptRef,
                name: formData.name,
                surname: formData.surname,
                phone: formData.phone,
                parentName: formData.parentName,
                parentPhone: formData.parentPhone,
                parentRelation: formData.parentRelation,
                inscriptionFee,
                subjectsTotal: calculateSubjectsTotal(),
                subjects: selectedSubjects,
                pack: packMode,
                total,
                items: created?.items, // existing dossier: only what was paid today
                updated: !!dossier,
            });
            setRegistrationSuccess(true);
            setShowSuccessModal(true);
        } catch (err: any) {
            // Registered meanwhile, or the search had not answered yet
            const existing = existingFrom(err);
            if (existing) {
                setSuggestions([existing]);
                window.scrollTo({ top: 0, behavior: 'smooth' });
                return;
            }
            console.error('Student creation error:', err);
            if (err.response) {
                const status = err.response.status;
                const message = err.response.data?.message || err.response.data?.error;

                if (status === 401) {
                    setError('Session expired. Please login again.');
                } else if (status === 403) {
                    setError('You do not have permission to create students.');
                } else if (status === 400) {
                    setError(message || 'Invalid data. Please check all fields.');
                } else {
                    setError(message || `Server error (${status}). Please try again.`);
                }
            } else if (err.request) {
                setError('Cannot connect to server. Please check if the backend is running.');
            } else {
                setError(err.message || 'An unexpected error occurred');
            }
        } finally {
            setLoading(false);
        }
    };

    const handleSuccessOk = () => {
        setShowSuccessModal(false);
        if (onSuccess) onSuccess();
        if (onSuccessRedirect) router.push(onSuccessRedirect);
    };

    const handleSuccessPrint = () => {
        handlePrint();
    };

    const selectedSubjects = getSelectedSubjects();
    const subjectsTotal = calculateSubjectsTotal();
    const total = calculateTotal();

    return (
        <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-50 p-4 phone:p-0 phone:bg-none print:p-0 print:bg-white">
            <div className="max-w-6xl mx-auto space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 phone:gap-4">
                    <div className="lg:col-span-2">
                        <form onSubmit={handleSubmit} className="bg-white p-8 phone:p-4 shadow-xl rounded-2xl border border-green-100">
                            <div className="text-center mb-8 space-y-2 border-b-2 border-green-600 pb-6">
                                <div className="flex justify-between text-sm font-bold text-gray-700">
                                    <span>{schoolProfile.city ? `A ${schoolProfile.city} ` : ''}Le : {new Date().toLocaleDateString()}</span>
                                    <span>ROYAUME DU MAROC</span>
                                </div>
                                <h2 className="font-bold text-lg text-gray-800">MINISTERE D'EDUCATION NATIONALE</h2>
                                <h1 className="font-bold text-3xl phone:text-2xl tracking-wider text-green-700">{schoolProfile.schoolName}</h1>
                                <div className="mt-4 inline-block border-2 border-green-600 px-6 phone:px-4 py-3 font-bold text-lg bg-green-50 rounded-lg">
                                    FICHE DE RENSEIGNEMENTS INDIVIDUELLE
                                </div>
                            </div>

                            {error && (
                                <div className="bg-red-50 text-red-600 p-4 rounded-lg mb-6 print:hidden border border-red-200">
                                    {error}
                                </div>
                            )}

                            {dossier ? (
                                <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-blue-500 bg-blue-50 p-4 print:hidden">
                                    <div>
                                        <p className="font-bold text-blue-900">Dossier de {dossierName(dossier)}</p>
                                        <p className="text-sm text-blue-800">Inscrit le {new Date(dossier.createdAt).toLocaleDateString('fr-FR')}. Cochez ou décochez les matières : ce dossier sera modifié à la date d&apos;aujourd&apos;hui.</p>
                                    </div>
                                    <button type="button" onClick={closeDossier} className="rounded-lg border border-blue-300 bg-white px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-100">Quitter ce dossier</button>
                                </div>
                            ) : suggestions.length > 0 && (
                                <div role="alert" className="mb-6 rounded-lg border-2 border-amber-400 bg-amber-50 p-4 print:hidden">
                                    <p className="font-bold text-amber-900">{suggestions[0].sure ? 'Cet élève a déjà un dossier' : 'Un élève du même nom existe déjà'}</p>
                                    <ul className="mt-2 divide-y divide-amber-200">
                                        {suggestions.map(d => (
                                            <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm text-gray-800">
                                                <span><b>{dossierName(d)}</b>{d.schoolLevel ? ` · ${d.schoolLevel}${d.schoolYear ? ` ${d.schoolYear}` : ''}` : ''}{d.parentPhone || d.phone ? ` · ${d.parentPhone || d.phone}` : ''} · inscrit le {new Date(d.createdAt).toLocaleDateString('fr-FR')}</span>
                                                <button type="button" onClick={() => openDossier(d)} className="rounded-lg bg-amber-600 px-4 py-2 font-bold text-white hover:bg-amber-700">Compléter ce dossier</button>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            <div className="space-y-6 mb-8">
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="bg-blue-100 p-2 rounded-lg">
                                        <User className="text-blue-600" size={24} />
                                    </div>
                                    <h3 className="text-xl font-bold text-gray-800">Informations Personnelles</h3>
                                </div>

                                <div className="mb-6"><PhotoPicker value={photo} onChange={setPhoto} label="Photo de l'élève (carte)" /></div>

                                <div className="grid grid-cols-2 phone:grid-cols-1 gap-6 phone:gap-4">
                                    <Input
                                        label="PRENOM *"
                                        name="surname"
                                        value={formData.surname}
                                        onChange={handleChange}
                                        required
                                        placeholder="Prénom de l'étudiant"
                                    />
                                    <Input
                                        label="NOM *"
                                        name="name"
                                        value={formData.name}
                                        onChange={handleChange}
                                        required
                                        placeholder="Nom de famille"
                                    />
                                </div>

                                <div className="grid grid-cols-2 phone:grid-cols-1 gap-6 phone:gap-4">
                                    <Input
                                        label="Lieu de naissance"
                                        name="birthPlace"
                                        value={formData.birthPlace}
                                        onChange={handleChange}
                                        placeholder="Ville de naissance"
                                    />
                                </div>

                                <div className="flex items-center gap-3 mb-4 mt-8">
                                    <div className="bg-purple-100 p-2 rounded-lg">
                                        <Users className="text-purple-600" size={24} />
                                    </div>
                                    <h3 className="text-xl font-bold text-gray-800">Parents</h3>
                                </div>

                                {/* One parent name, written as on the documents: « Fille ou fils de … » */}
                                <div className="grid grid-cols-2 phone:grid-cols-1 gap-6 phone:gap-4">
                                    <Input
                                        label="Fille ou fils de *"
                                        name="parentName"
                                        value={formData.parentName}
                                        onChange={handleChange}
                                        required
                                        placeholder="Nom complet du parent"
                                    />
                                    <Input
                                        label="Téléphone Parent *"
                                        name="parentPhone"
                                        value={formData.parentPhone}
                                        onChange={handleChange}
                                        required
                                        placeholder="06XXXXXXXX"
                                    />
                                </div>

                                <div className="flex items-center gap-3 mb-4 mt-8">
                                    <div className="bg-orange-100 p-2 rounded-lg">
                                        <MapPin className="text-orange-600" size={24} />
                                    </div>
                                    <h3 className="text-xl font-bold text-gray-800">Coordonnées</h3>
                                </div>

                                <Input
                                    label="Adresse des parents"
                                    name="address"
                                    value={formData.address}
                                    onChange={handleChange}
                                    placeholder="Adresse complète"
                                />

                                <Input
                                    label="Numéro de téléphone (Mobile)"
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleChange}
                                    placeholder="06XXXXXXXX"
                                />

                                <div className="flex items-center gap-3 mb-4 mt-8">
                                    <div className="bg-green-100 p-2 rounded-lg">
                                        <GraduationCap className="text-green-600" size={24} />
                                    </div>
                                    <h3 className="text-xl font-bold text-gray-800">Scolarité</h3>
                                </div>

                                <div className="grid grid-cols-2 phone:grid-cols-1 gap-6 phone:gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            Niveau scolaire
                                        </label>
                                        <select
                                            name="schoolLevel"
                                            value={formData.schoolLevel}
                                            onChange={(e) => { const v = e.target.value; setFormData(prev => ({ ...prev, schoolLevel: v, schoolYear: v === prev.schoolLevel ? prev.schoolYear : '' })); setSubjects({}); }}
                                            className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-200 transition-colors"
                                        >
                                            <option value="">Sélectionner un niveau</option>
                                            <option value="PRIMAIRE">Primaire</option>
                                            <option value="COLLEGE">Collège</option>
                                            <option value="LYCEE">Lycée</option>
                                            {/* Communication also takes people outside school */}
                                            {isCom && <option value="AUTRE">Autre</option>}
                                        </select>
                                    </div>
                                    {CLASS_OPTIONS[formData.schoolLevel] && (
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                                {CLASS_OPTIONS[formData.schoolLevel].label}
                                            </label>
                                            <select
                                                name="schoolYear"
                                                value={formData.schoolYear}
                                                onChange={(e) => { const v = e.target.value; setFormData(prev => ({ ...prev, schoolYear: v })); setSubjects({}); }}
                                                className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-200 transition-colors"
                                            >
                                                <option value="">Sélectionner…</option>
                                                {CLASS_OPTIONS[formData.schoolLevel].options.map(y => <option key={y} value={y}>{y}</option>)}
                                            </select>
                                        </div>
                                    )}
                                    <Input
                                        label="Nom de l'Ecole pour les étudiants"
                                        name="currentSchool"
                                        value={formData.currentSchool}
                                        onChange={handleChange}
                                        placeholder="Nom de l'établissement"
                                    />
                                </div>
                            </div>

                            <div className="border-t-2 border-green-200 pt-8">
                                <div className="flex items-center gap-3 mb-6">
                                    <div className="bg-indigo-100 p-2 rounded-lg">
                                        <BookOpen className="text-indigo-600" size={24} />
                                    </div>
                                    <h3 className="text-xl font-bold text-gray-800">{isCom ? 'Les cours de Communication (langues)' : 'Les Cours de Soutien'}</h3>
                                </div>

                                {!formData.schoolLevel ? (
                                    <div className="bg-yellow-50 border-2 border-yellow-200 rounded-lg p-8 phone:p-4 text-center">
                                        <BookOpen className="mx-auto text-yellow-400 mb-3" size={48} />
                                        <p className="text-yellow-700 font-medium">
                                            Veuillez d'abord sélectionner le niveau scolaire pour activer la sélection des cours
                                        </p>
                                    </div>
                                ) : (
                                    <>
                                    <div className={`mb-4 rounded-lg border-2 p-4 ${packMode ? 'border-green-500 bg-green-50' : 'border-gray-200 bg-white'}`}>
                                        <div className="flex flex-wrap items-center gap-4">
                                            <button
                                                type="button"
                                                aria-pressed={packMode}
                                                onClick={() => setPackMode(v => !v)}
                                                className={`flex items-center gap-2 rounded-lg border-2 px-4 py-2 font-bold transition-colors ${packMode ? 'border-green-600 bg-green-600 text-white' : 'border-green-600 bg-white text-green-700 hover:bg-green-50'}`}
                                            >
                                                {packMode ? <CheckCircle size={18} /> : <Package size={18} />} Pack
                                            </button>
                                            {packMode ? (
                                                <label className="flex items-center gap-2 font-semibold text-gray-700">
                                                    Prix du pack
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="any"
                                                        value={packPriceText}
                                                        onChange={(e) => setPackPriceText(e.target.value)}
                                                        placeholder="0"
                                                        className="w-32 px-3 py-2 border-2 border-green-300 rounded-lg text-right font-bold focus:border-green-500 focus:outline-none"
                                                    />
                                                    DH / mois
                                                </label>
                                            ) : (
                                                <span className="text-sm text-gray-500">Un seul prix pour plusieurs matières</span>
                                            )}
                                        </div>
                                        {packMode && <p className="mt-2 text-sm text-gray-600">Cochez les matières du pack ci-dessous. Le prix du pack remplace leurs prix.</p>}
                                    </div>
                                    <div className="overflow-x-auto rounded-lg border border-gray-200">
                                        <table className="w-full border-collapse">
                                            <thead>
                                                <tr className="bg-gradient-to-r from-green-100 to-emerald-100">
                                                    <th className="border border-gray-200 p-3 text-left font-bold text-gray-700">Matières</th>
                                                    <th className="border border-gray-200 p-3 text-center font-bold text-gray-700">Sélection</th>
                                                    <th className="border border-gray-200 p-3 text-center font-bold text-gray-700 w-40">Prix (DH)</th>
                                                </tr>
                                            </thead>
                                            <tbody className="bg-white">
                                                {(() => {
                                                    const availableSubjects = getAvailableSubjects();
                                                    const scientificSubjects = availableSubjects.filter(s => s.category === 'scientific');
                                                    const languageSubjects = availableSubjects.filter(s => s.category === 'language');
                                                    const otherSubjects = availableSubjects.filter(s => s.category === 'other');
                                                    const communicationSubjects = availableSubjects.filter(s => s.category === 'communication');

                                                    return (
                                                        <>
                                                            {scientificSubjects.length > 0 && (
                                                                <>
                                                                    <tr className="bg-blue-50">
                                                                        <td className="border border-gray-200 p-3 font-bold text-blue-800" colSpan={3}>
                                                                            {isCom ? 'Communication' : 'Soutien scolaire'}
                                                                        </td>
                                                                    </tr>
                                                                    {scientificSubjects.map((subject) => (
                                                                        <tr key={subject.key} className="hover:bg-gray-50 transition-colors">
                                                                            <td className="border border-gray-200 p-3 pl-8">- {subject.label}</td>
                                                                            <td className="border border-gray-200 p-3 text-center">
                                                                                <input
                                                                                    type="checkbox"
                                                                                    name={subject.key}
                                                                                    checked={subjects[subject.key] !== undefined}
                                                                                    onChange={handleSubjectChange}
                                                                                    className="w-6 h-6 text-green-600 rounded focus:ring-green-500 cursor-pointer"
                                                                                />
                                                                            </td>
                                                                            <td className="border border-gray-200 p-3 text-center">
                                                                                <input
                                                                                    type="number"
                                                                                    value={subjects[subject.key] !== undefined ? subjects[subject.key] : ''}
                                                                                    onChange={(e) => handlePriceChange(subject.key, e.target.value)}
                                                                                    disabled={packMode || subjects[subject.key] === undefined}
                                                                                    placeholder="0"
                                                                                    className="w-full px-2 py-1 border border-gray-300 rounded text-right focus:border-green-500 focus:outline-none disabled:bg-gray-100 disabled:text-gray-400"
                                                                                />
                                                                            </td>
                                                                        </tr>
                                                                    ))}
                                                                </>
                                                            )}

                                                            {languageSubjects.length > 0 && (
                                                                <>
                                                                    <tr className="bg-purple-50">
                                                                        <td className="border border-gray-200 p-3 font-bold text-purple-800" colSpan={3}>
                                                                            🌍 Les Langues
                                                                        </td>
                                                                    </tr>
                                                                    {languageSubjects.map((subject) => (
                                                                        <tr key={subject.key} className="hover:bg-gray-50 transition-colors">
                                                                            <td className="border border-gray-200 p-3 pl-8">- {subject.label}</td>
                                                                            <td className="border border-gray-200 p-3 text-center">
                                                                                <input
                                                                                    type="checkbox"
                                                                                    name={subject.key}
                                                                                    checked={subjects[subject.key] !== undefined}
                                                                                    onChange={handleSubjectChange}
                                                                                    className="w-6 h-6 text-green-600 rounded focus:ring-green-500 cursor-pointer"
                                                                                />
                                                                            </td>
                                                                            <td className="border border-gray-200 p-3 text-center">
                                                                                <input
                                                                                    type="number"
                                                                                    value={subjects[subject.key] !== undefined ? subjects[subject.key] : ''}
                                                                                    onChange={(e) => handlePriceChange(subject.key, e.target.value)}
                                                                                    disabled={packMode || subjects[subject.key] === undefined}
                                                                                    placeholder="0"
                                                                                    className="w-full px-2 py-1 border border-gray-300 rounded text-right focus:border-green-500 focus:outline-none disabled:bg-gray-100 disabled:text-gray-400"
                                                                                />
                                                                            </td>
                                                                        </tr>
                                                                    ))}
                                                                </>
                                                            )}

                                                            {otherSubjects.length > 0 && (
                                                                <>
                                                                    <tr className="bg-orange-50">
                                                                        <td className="border border-gray-200 p-3 font-bold text-orange-800" colSpan={3}>
                                                                            ✨ Autre
                                                                        </td>
                                                                    </tr>
                                                                    {otherSubjects.map((subject) => (
                                                                        <tr key={subject.key} className="hover:bg-gray-50 transition-colors">
                                                                            <td className="border border-gray-200 p-3 pl-8">- {subject.label}</td>
                                                                            <td className="border border-gray-200 p-3 text-center">
                                                                                <input
                                                                                    type="checkbox"
                                                                                    name={subject.key}
                                                                                    checked={subjects[subject.key] !== undefined}
                                                                                    onChange={handleSubjectChange}
                                                                                    className="w-6 h-6 text-green-600 rounded focus:ring-green-500 cursor-pointer"
                                                                                />
                                                                            </td>
                                                                            <td className="border border-gray-200 p-3 text-center">
                                                                                <input
                                                                                    type="number"
                                                                                    value={subjects[subject.key] !== undefined ? subjects[subject.key] : ''}
                                                                                    onChange={(e) => handlePriceChange(subject.key, e.target.value)}
                                                                                    disabled={packMode || subjects[subject.key] === undefined}
                                                                                    placeholder="0"
                                                                                    className="w-full px-2 py-1 border border-gray-300 rounded text-right focus:border-green-500 focus:outline-none disabled:bg-gray-100 disabled:text-gray-400"
                                                                                />
                                                                            </td>
                                                                        </tr>
                                                                    ))}
                                                                </>
                                                            )}

                                                            {communicationSubjects.length > 0 && (
                                                                <>
                                                                    <tr className="bg-cyan-50">
                                                                        <td className="border border-gray-200 p-3 font-bold text-cyan-800" colSpan={3}>
                                                                            🗣️ Communication (langues)
                                                                        </td>
                                                                    </tr>
                                                                    {communicationSubjects.map((subject) => (
                                                                        <tr key={subject.key} className="hover:bg-gray-50 transition-colors">
                                                                            <td className="border border-gray-200 p-3 pl-8">- {subject.label}</td>
                                                                            <td className="border border-gray-200 p-3 text-center">
                                                                                <input
                                                                                    type="checkbox"
                                                                                    name={subject.key}
                                                                                    checked={subjects[subject.key] !== undefined}
                                                                                    onChange={handleSubjectChange}
                                                                                    className="w-6 h-6 text-green-600 rounded focus:ring-green-500 cursor-pointer"
                                                                                />
                                                                            </td>
                                                                            <td className="border border-gray-200 p-3 text-center">
                                                                                <input
                                                                                    type="number"
                                                                                    value={subjects[subject.key] !== undefined ? subjects[subject.key] : ''}
                                                                                    onChange={(e) => handlePriceChange(subject.key, e.target.value)}
                                                                                    disabled={packMode || subjects[subject.key] === undefined}
                                                                                    placeholder="0"
                                                                                    className="w-full px-2 py-1 border border-gray-300 rounded text-right focus:border-green-500 focus:outline-none disabled:bg-gray-100 disabled:text-gray-400"
                                                                                />
                                                                            </td>
                                                                        </tr>
                                                                    ))}
                                                                </>
                                                            )}
                                                        </>
                                                    );
                                                })()}
                                            </tbody>
                                        </table>
                                    </div>
                                    </>
                                )}
                            </div>

                            <div className="mt-8 flex gap-4 print:hidden">
                                <Button
                                    type="submit"
                                    disabled={loading}
                                    className="flex-1 bg-gradient-to-r from-green-600 to-emerald-600 text-white font-bold py-4 rounded-xl shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                >
                                    <Save size={20} /> {dossier ? 'Enregistrer dans le dossier' : "Enregistrer l'inscription"}
                                </Button>
                            </div>
                        </form>
                    </div>

                    <div className="lg:col-span-1">
                        <div className="bg-white rounded-2xl shadow-xl border border-green-100 p-6 phone:p-4 sticky top-4">
                            <div className="flex items-center gap-3 mb-6 pb-4 border-b-2 border-green-200">
                                <div className="bg-green-100 p-2 rounded-lg">
                                    <ShoppingCart className="text-green-600" size={24} />
                                </div>
                                <h3 className="text-xl font-bold text-gray-800">Récapitulatif</h3>
                            </div>

                            <div className="mb-6">
                                <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-2">
                                        <CreditCard className="text-blue-500" size={18} />
                                        <span className="font-semibold text-gray-700">Frais d'inscription</span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    aria-pressed={alreadyRegistered}
                                    onClick={() => setAlreadyRegistered(v => !v)}
                                    className={`mb-3 flex w-full items-center justify-center gap-2 rounded-lg border-2 px-3 py-2 text-sm font-bold transition-colors ${alreadyRegistered ? 'border-blue-600 bg-blue-600 text-white' : 'border-blue-600 bg-white text-blue-700 hover:bg-blue-50'}`}
                                >
                                    {alreadyRegistered && <CheckCircle size={16} />} Déjà inscrit
                                </button>
                                <p className="mb-3 text-xs text-gray-500">{alreadyRegistered ? "Pas de frais d'inscription pour cet élève" : 'Modifiable selon votre besoin'}</p>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="number"
                                        value={inscriptionFee}
                                        onChange={(e) => setTypedFee(Math.max(0, Number(e.target.value)))}
                                        disabled={alreadyRegistered}
                                        className="w-32 disabled:bg-gray-100 disabled:text-gray-400 px-3 py-2 border-2 border-green-200 rounded-lg text-right font-bold focus:border-green-500 focus:ring-2 focus:ring-green-200"
                                    />
                                    <span className="font-bold text-gray-700">DH</span>
                                </div>
                            </div>

                            <div className="mb-6">
                                <div className="flex items-center gap-2 mb-3">
                                    <Calculator className="text-purple-500" size={18} />
                                    <span className="font-semibold text-gray-700">Matières sélectionnées</span>
                                </div>

                                {selectedSubjects.length === 0 ? (
                                    <div className="text-center py-8 text-gray-400">
                                        <BookOpen size={48} className="mx-auto mb-2 opacity-30" />
                                        <p className="text-sm">Aucune matière sélectionnée</p>
                                    </div>
                                ) : (
                                    <div className="space-y-2 max-h-64 overflow-y-auto">
                                        {selectedSubjects.map((subject, index) => (
                                            <div key={index} className="flex items-center justify-between p-3 bg-green-50 rounded-lg border border-green-100">
                                                <div className="flex items-center gap-2">
                                                    <CheckCircle className="text-green-600" size={16} />
                                                    <span className="text-sm font-medium text-gray-700">{subject.name}</span>
                                                </div>
                                                <span className="flex items-center gap-2">
                                                    {!packMode && <span className="font-bold text-green-700">{subject.price} DH</span>}
                                                    {dossier && <button type="button" aria-label={`Retirer ${subject.name}`} title="Retirer" onClick={() => setSubjects(({ [subject.key]: _, ...rest }) => rest)} className="px-1 text-lg leading-none text-gray-400 hover:text-red-600">×</button>}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {selectedSubjects.length > 0 && (
                                <div className="flex items-center justify-between py-3 border-t border-gray-200">
                                    <span className="text-gray-600 font-medium">{packMode ? 'Prix du pack:' : 'Sous-total matières:'}</span>
                                    <span className="font-bold text-gray-800">{subjectsTotal} DH</span>
                                </div>
                            )}

                            {dossier && subjectsTotal - calculateDue() > 0 && (
                                <div className="flex items-center justify-between py-3 border-t border-gray-200">
                                    <span className="text-gray-600 font-medium">Déjà payé ce mois:</span>
                                    <span className="font-bold text-blue-700">− {Math.round((subjectsTotal - calculateDue()) * 100) / 100} DH</span>
                                </div>
                            )}

                            <div className="mt-6 pt-6 border-t-2 border-green-300">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-xl font-bold text-gray-800">Total à payer:</span>
                                    <div className="text-right">
                                        <div className="text-3xl phone:text-2xl font-bold text-green-600">{total}</div>
                                        <div className="text-sm text-gray-500 font-semibold">DH</div>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
                                <p className="text-xs text-blue-800 text-center">
                                    💳 Le paiement sera effectué lors de la validation de l'inscription
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {showSuccessModal && (
                    <div className="sheet fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                        <div className="bg-white rounded-lg p-8 phone:p-4 max-w-md w-full mx-4 shadow-2xl">
                            <div className="text-center mb-6">
                                <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
                                    <CheckCircle className="text-green-600" size={32} />
                                </div>
                                <h2 className="text-2xl font-bold text-gray-900 mb-2">Enregistré avec succès!</h2>
                                <p className="text-gray-600">{lastRegisteredStudent?.updated ? `Le dossier a été modifié le ${new Date().toLocaleDateString('fr-FR')}.` : "L'inscription a été enregistrée avec succès."}</p>
                                {lastRegisteredStudent?.id && (
                                    <div className="mt-4 flex items-center justify-center gap-2 text-sm text-gray-600">
                                        <span>Lien de suivi pour les parents :</span>
                                        <ShareProfileButton
                                            kind="student"
                                            id={lastRegisteredStudent.id}
                                            name={`${lastRegisteredStudent.name} ${lastRegisteredStudent.surname || ''}`.trim()}
                                            phone={lastRegisteredStudent.parentPhone || lastRegisteredStudent.phone}
                                        />
                                    </div>
                                )}
                            </div>
                            <div className="flex gap-3">
                                <Button
                                    onClick={handleSuccessPrint}
                                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center gap-2"
                                >
                                    <Printer size={18} /> Imprimer
                                </Button>
                                <Button
                                    onClick={handleSuccessOk}
                                    className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                                >
                                    OK
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
