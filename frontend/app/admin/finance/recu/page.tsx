'use client';

import { useState, useEffect, useMemo } from 'react';
import { getDefaultLogo } from '@/lib/branding';
import { useSchoolProfile, DEFAULT_SCHOOL_NAME } from '@/hooks/useSchoolProfile';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import Button from '@/components/Button';
import { printSoutienReceipt, buildSoutienReceiptHtml, receiptTitleFor } from '@/lib/printSoutienReceipt';
import DeleteWithMoneyDialog from '@/components/DeleteWithMoneyDialog';
import { deleteFormationInscription } from '@/components/formation/FormationInscriptionsManager';
import { receiptNumberOf } from '@/lib/receiptNumber';
import { PACK_NOTE, packLabel } from '@/lib/pack';
import {
    PlusCircle,
    Edit,
    Trash2,
    Eye,
    Printer,
    Search,
    User,
    X,
    ArrowLeft,
    GraduationCap,
    CheckCircle,
    Calendar,
    Phone,
    CreditCard,
    FileText,
    Languages,
    Layers,
} from 'lucide-react';

type ItemSource =
    | { type: 'inscription'; inscriptionId: string }
    | { type: 'subject'; subjectKey: string };

interface ReceiptItem {
    description: string;
    amount: number;
    source?: ItemSource;
}

interface Receipt {
    id: number;
    date: string;
    time?: string;
    receiptNumber: string;
    issuedTo: string;
    phoneNumber?: string;
    studentId?: string;
    items: ReceiptItem[];
    totalAmount: number;
    amountPaid: number;
    paymentMethod: 'Cash' | 'Check';
    receiptType: 'Soutien' | 'Communication' | 'Mixte' | 'Formation' | 'Other';
    checkNumber?: string;
    notes?: string;
    byInstallments?: boolean; // edited in Formation Pro, where the months are
    category?: string; // formation name
    payment?: boolean; // monthly fee, instalment…: printed from the payment, not edited here
    orphan?: boolean; // its registration was deleted, the money is still counted
    frozen?: boolean; // the dossier changed since: this receipt stays as it was
}

const AUTO_NUMBER = 'Automatique';

const titleOf = (r: Receipt) => receiptTitleFor(r.payment && r.items.some(i => i.description.startsWith('Mensualité')) ? 'Mensualité' : r.receiptType);

// Lines as printed at registration: a pack on one line, no line for a free registration
const printedItems = (receipt: Receipt): ReceiptItem[] => {
    const subjects = receipt.items.filter(i => i.source?.type === 'subject');
    const others = receipt.items.filter(i => i.source?.type !== 'subject');
    const lines = receipt.notes?.includes(PACK_NOTE) && subjects.length > 1
        ? [...others, { description: packLabel(subjects.map(s => s.description)), amount: subjects.reduce((t, s) => t + s.amount, 0) }]
        : receipt.items;
    const paid = lines.filter(i => i.source?.type !== 'inscription' || i.amount > 0);
    return paid.length ? paid : lines;
};

export default function RecuPage() {
    const router = useRouter();
    const [view, setView] = useState<'list' | 'form'>('list');
    const [receipts, setReceipts] = useState<Receipt[]>([]);
    const [editingReceipt, setEditingReceipt] = useState<Receipt | null>(null);
    const [deleting, setDeleting] = useState<Receipt | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [viewingReceipt, setViewingReceipt] = useState<Receipt | null>(null);
    const [allStudents, setAllStudents] = useState<any[]>([]);
    const [isLoadingStudents, setIsLoadingStudents] = useState(false);
    const [studentSearchSubTerm, setStudentSearchSubTerm] = useState('');
    const [showStudentDropdown, setShowStudentDropdown] = useState(false);
    // Local day (not UTC) — the list opens on today's receipts
    const localDay = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const [filterDate, setFilterDate] = useState(localDay());
    const [filterMonth, setFilterMonth] = useState('');
    const [filterType, setFilterType] = useState<'all' | 'Soutien' | 'Communication' | 'Mixte' | 'Formation' | 'Other'>('all');

    const initialFormState = {
        date: new Date().toISOString().substring(0, 10),
        time: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
        receiptNumber: AUTO_NUMBER, // given by the server
        issuedTo: '',
        phoneNumber: '',
        studentId: '' as string | undefined,
        items: [{ description: '', amount: 0 }] as ReceiptItem[],
        amountPaid: '',
        paymentMethod: 'Cash' as 'Cash' | 'Check',
        receiptType: 'Soutien' as 'Soutien' | 'Communication' | 'Mixte' | 'Formation' | 'Other',
        checkNumber: '',
        notes: '',
    };

    const [formData, setFormData] = useState(initialFormState);
    const { profile: sharedProfile } = useSchoolProfile();
    const [schoolProfile, setSchoolProfile] = useState({
        schoolName: DEFAULT_SCHOOL_NAME,
        address: '',
        city: '',
        phone: '',
        logo: getDefaultLogo() as string | null
    });

    // Always use the profile saved in Paramètres (server), kept fresh by useSchoolProfile
    useEffect(() => {
        setSchoolProfile({
            schoolName: sharedProfile.schoolName,
            address: sharedProfile.address || '',
            city: sharedProfile.city || '',
            phone: sharedProfile.phone || '',
            logo: sharedProfile.logo || getDefaultLogo(),
        });
    }, [sharedProfile]);
    const totalAmount = useMemo(() => formData.items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0), [formData.items]);

    useEffect(() => {
        loadReceipts();
        loadStudents();
    }, []);

    const loadStudents = async () => {
        setIsLoadingStudents(true);
        try {
            const response = await api.get('/students');
            if (response.data.success) {
                setAllStudents(response.data.data);
            }
        } catch (error) {
            console.error('Error loading students:', error);
        } finally {
            setIsLoadingStudents(false);
        }
    };


    const loadReceipts = async () => {
        try {
            const [response, others] = await Promise.all([
                api.get('/inscriptions'),
                api.get('/payments/receipts').then(r => r.data?.data || []),
            ]);
            if (response.data.success) {
                // Added to an existing dossier: its receipt comes from the payments
                const apiInscriptions = response.data.data.filter((i: any) => !i.note?.startsWith('Dossier modifié'));
                const TYPES: Record<string, Receipt['receiptType']> = { SOUTIEN: 'Soutien', COMMUNICATION: 'Communication', MIXTE: 'Mixte', FORMATION: 'Formation' };
                const paymentReceipts: Receipt[] = others.map((p: any) => ({
                    id: p.id,
                    date: p.date.substring(0, 10),
                    time: new Date(p.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
                    receiptNumber: receiptNumberOf(p),
                    issuedTo: p.name || 'Inconnu',
                    phoneNumber: p.phone,
                    studentId: p.studentId,
                    items: p.items,
                    totalAmount: p.total,
                    amountPaid: p.total,
                    paymentMethod: /ch(e|è)(que|ck)/i.test(p.method) ? 'Check' : 'Cash',
                    receiptType: TYPES[p.type] || 'Other',
                    payment: true,
                    orphan: p.orphan,
                }));
                const mappedReceipts: Receipt[] = apiInscriptions.map((ins: any) => {
                    // deduce subject total from student data, if available
                    // (a training has no subjects: those of the student are on another receipt)
                    const subjects = ins.type === 'FORMATION' ? null : ins.subjects ?? ins.student?.subjects;
                    const subjectTotal = subjects
                        ? Object.values(subjects as Record<string, any>).reduce((sum: number, value: any) => {
                            if (typeof value === 'number') return sum + value;
                            if (typeof value === 'string' && !Number.isNaN(Number(value))) return sum + Number(value);
                            return sum;
                        }, 0)
                        : 0;

                    // Training paid by months: this receipt is for the money given at registration
                    const inscriptionAmount = Number(ins.amountOnReceipt ?? ins.amount) || 0;
                    const totalCalc = inscriptionAmount + subjectTotal;

                    const subjectsItems: ReceiptItem[] = subjects
                        ? Object.entries(subjects).map(([key, value]: [string, any]) => ({
                            description: key.startsWith('com_')
                                ? `Communication · ${key.slice(4).replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}`
                                : key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
                            amount: Number(value) || 0,
                            source: { type: 'subject', subjectKey: key }
                        }))
                        : [];

                    const items: ReceiptItem[] = [
                        {
                            description: ins.type === 'SOUTIEN' ? 'Inscription Soutien' : ins.type === 'COMMUNICATION' ? 'Inscription Communication' : ins.type === 'MIXTE' ? 'Inscription (Soutien + Communication)' : ins.installments > 1 ? `${ins.category} (1er versement)` : 'Inscription Formation',
                            amount: inscriptionAmount,
                            source: { type: 'inscription', inscriptionId: ins.id }
                        },
                        ...subjectsItems
                    ];

                    return {
                        id: ins.id,
                        date: ins.date.substring(0, 10),
                        time: new Date(ins.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
                        receiptNumber: receiptNumberOf(ins),
                        issuedTo: `${ins.student?.name || ''} ${ins.student?.surname || ''}`.trim() || 'Inconnu',
                        phoneNumber: ins.student?.phone || ins.student?.parentPhone || '',
                        studentId: ins.studentId,
                        items,
                        totalAmount: totalCalc,
                        amountPaid: totalCalc,
                        paymentMethod: 'Cash',
                        receiptType: ins.type === 'SOUTIEN' ? 'Soutien' : ins.type === 'COMMUNICATION' ? 'Communication' : ins.type === 'MIXTE' ? 'Mixte' : ins.type === 'FORMATION' ? 'Formation' : 'Other',
                        notes: ins.note || '',
                        byInstallments: ins.installments > 1,
                        category: ins.category,
                        frozen: !!ins.subjects,
                    };
                });
                setReceipts([...mappedReceipts, ...paymentReceipts]);
            } else {
                // Fallback to localStorage if API fails or returns no success
                const stored = localStorage.getItem('receipts');
                if (stored) setReceipts(JSON.parse(stored));
            }
        } catch (error) {
            console.error('Error loading receipts:', error);
            // Fallback
            const stored = localStorage.getItem('receipts');
            if (stored) setReceipts(JSON.parse(stored));
        }
    };

    const subjectKeyFromDescription = (description: string, taken: Set<string>) => {
        const base = description
            .normalize('NFD').replace(/[̀-ͯ]/g, '')
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '') || 'matiere';

        let key = base;
        let n = 1;
        while (taken.has(key)) key = `${base}_${n++}`;
        taken.add(key);
        return key;
    };

    const handleFormSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        try {
            // Each item is either tied to an inscription's amount or a student's subject
            // price. A receipt has no storage of its own, so its montants only "stick"
            // if we write them back to whichever record they came from.
            for (const item of formData.items) {
                if (item.source?.type === 'inscription') {
                    await api.put(`/inscriptions/${item.source.inscriptionId}`, {
                        amount: Number(item.amount) || 0,
                    });
                }
            }

            const subjectItems = formData.items.filter(i => i.source?.type === 'subject');
            // Rows added via "Ajouter un article" (a new matière) have no source yet —
            // they need to become new keys in the student's subjects map to be saved.
            const newSubjectItems = formData.items.filter(i => !i.source && i.description.trim());

            if (formData.studentId && (subjectItems.length > 0 || newSubjectItems.length > 0)) {
                // A training receipt does not show the student's soutien subjects: keep them
                const subjects: Record<string, number> = formData.receiptType === 'Formation'
                    ? { ...((await api.get(`/students/${formData.studentId}`)).data?.data?.subjects || {}) } : {};
                const usedKeys = new Set<string>(Object.keys(subjects));
                subjectItems.forEach(i => {
                    const key = (i.source as { type: 'subject'; subjectKey: string }).subjectKey;
                    usedKeys.add(key);
                    subjects[key] = Number(i.amount) || 0;
                });
                newSubjectItems.forEach(i => {
                    const key = subjectKeyFromDescription(i.description, usedKeys);
                    subjects[key] = Number(i.amount) || 0;
                });
                await api.put(`/students/${formData.studentId}`, { subjects });
            }

            // The receipt total only lives in Inscription.amount + Student.subjects —
            // neither of which is a Payment. So "montant payé" and the payment
            // history/Documents page could silently drift apart from what the
            // receipt actually shows. Reconcile: make sure the payments already
            // recorded for this receipt (tagged by student + type) add up to
            // exactly this receipt's total, topping up (or correcting down) with
            // one adjustment payment for the difference.
            if (formData.studentId) {
                const marker = `[recu:${formData.receiptType}:${formData.studentId}]`;
                // Inscription creation already auto-records one payment for the
                // registration fee (note: "Paiement pour inscription: TYPE - ...").
                // Fold that into the baseline too, so the very first reconciliation
                // only tops up what's genuinely missing (e.g. subjects that were
                // never paid) instead of double-counting the registration fee.
                const legacyPrefix = `Paiement pour inscription: ${formData.receiptType === 'Soutien' ? 'SOUTIEN' : formData.receiptType === 'Communication' ? 'COMMUNICATION' : formData.receiptType === 'Mixte' ? 'MIXTE' : formData.receiptType === 'Formation' ? 'FORMATION' : '-'}${formData.receiptType === 'Formation' && editingReceipt?.category ? ` - ${editingReceipt.category}` : ''}`;
                const receiptInscriptionId = formData.items.map(i => i.source).find((s): s is { type: 'inscription'; inscriptionId: string } => s?.type === 'inscription')?.inscriptionId;
                const freshStudent = await api.get(`/students/${formData.studentId}`);
                const existingPayments: any[] = freshStudent.data?.data?.payments || [];
                const alreadyRecorded = existingPayments
                    .filter(p => p.inscriptionId
                        // Money known to be for one registration only counts for that one
                        ? p.inscriptionId === receiptInscriptionId
                        : typeof p.note === 'string' && (p.note.startsWith(marker) || p.note.startsWith(legacyPrefix)
                        // Registration form (Soutien): fee + first month in one payment
                        || (formData.receiptType === 'Soutien' && p.note.startsWith("Paiement à l'inscription") && !p.note.startsWith("Paiement à l'inscription (Communication)"))
                        || (formData.receiptType === 'Communication' && p.note.startsWith("Paiement à l'inscription (Communication)"))
                        // Reçu mixte: its money is in two payments (Soutien part + Communication part)
                        || (formData.receiptType === 'Mixte' && p.note.startsWith("Paiement à l'inscription"))))
                    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

                const delta = totalAmount - alreadyRecorded;
                if (Math.abs(delta) > 0.001) {
                    const label = editingReceipt
                        ? `Modification du reçu ${formData.receiptNumber}${delta < 0 ? ' (correction à la baisse)' : ''}`
                        : 'Paiement par reçu';
                    await api.post('/payments', {
                        studentId: formData.studentId,
                        amount: delta,
                        method: formData.paymentMethod === 'Cash' ? 'CASH' : 'CHECK',
                        date: formData.date,
                        note: `${marker}${label}`,
                        ...(receiptInscriptionId ? { inscriptionId: receiptInscriptionId } : {}),
                    });
                }
            }

            await loadReceipts();
            setView('list');
            setEditingReceipt(null);
            setFormData(initialFormState);
        } catch (error) {
            console.error('Error saving receipt:', error);
            alert("Échec de l'enregistrement du reçu");
        }
    };

    // Every receipt is printed in A5 with the full YouMed design (client request)
    const handlePrint = (receipt: Receipt) => {
        printSoutienReceipt({ ...receipt, items: printedItems(receipt), receiptTitle: titleOf(receipt) }, schoolProfile, 'a5');
    };

    const addItem = () => {
        setFormData(prev => ({
            ...prev,
            items: [...prev.items, { description: '', amount: 0 }]
        }));
    };

    const removeItem = (index: number) => {
        if (formData.items.length > 1) {
            setFormData(prev => ({
                ...prev,
                items: prev.items.filter((_, i) => i !== index)
            }));
        }
    };

    const handleItemChange = (index: number, field: 'description' | 'amount', value: string) => {
        const newItems = [...formData.items];
        if (field === 'amount') {
            newItems[index] = { ...newItems[index], amount: Number(value) };
        } else {
            newItems[index] = { ...newItems[index], description: value };
        }
        setFormData(prev => ({ ...prev, items: newItems }));
    };

    const filteredStudents = useMemo(() => {
        let students = allStudents;

        // Filter by type
        if (formData.receiptType === 'Soutien') {
            students = students.filter(s => s.inscriptions?.some((i: any) => i.type === 'SOUTIEN'));
        } else if (formData.receiptType === 'Communication') {
            students = students.filter(s => s.inscriptions?.some((i: any) => i.type === 'COMMUNICATION'));
        } else if (formData.receiptType === 'Mixte') {
            students = students.filter(s => s.inscriptions?.some((i: any) => i.type === 'MIXTE'));
        } else if (formData.receiptType === 'Formation') {
            students = students.filter(s => s.inscriptions?.some((i: any) => i.type === 'FORMATION'));
        }

        // Filter by search term
        if (studentSearchSubTerm) {
            const term = studentSearchSubTerm.toLowerCase();
            students = students.filter(s =>
                s.name.toLowerCase().includes(term) ||
                s.surname.toLowerCase().includes(term)
            );
        }

        return students;
    }, [allStudents, formData.receiptType, studentSearchSubTerm]);

    const filteredReceipts = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        return receipts.filter(r => {
            const matchesSearch = !q || r.issuedTo.toLowerCase().includes(q) || r.receiptNumber.toLowerCase().includes(q);
            // Searching a name / number looks through every date
            const matchesDate = !!q || !filterDate || r.date === filterDate;
            const matchesMonth = !!q || !filterMonth || r.date.startsWith(filterMonth);
            const matchesType = filterType === 'all' || r.receiptType === filterType;
            return matchesSearch && matchesDate && matchesMonth && matchesType;
        });
    }, [receipts, searchTerm, filterDate, filterMonth, filterType]);
    const filteredTotal = useMemo(() => filteredReceipts.reduce((sum, r) => sum + (Number(r.totalAmount) || 0), 0), [filteredReceipts]);
    const periodLabel = searchTerm.trim() ? `Résultats pour « ${searchTerm.trim()} » (toutes dates)`
        : filterDate === localDay() ? "Reçus d'aujourd'hui"
        : filterDate === localDay(-1) ? "Reçus d'hier"
        : filterDate ? `Reçus du ${new Date(filterDate + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`
        : filterMonth ? `Reçus de ${new Date(filterMonth + '-01T00:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`
        : 'Tous les reçus';

    const organizedReceipts = useMemo(() => {
        const sorted = [...filteredReceipts].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        return {
            Soutien: sorted.filter(r => r.receiptType === 'Soutien'),
            Communication: sorted.filter(r => r.receiptType === 'Communication'),
            Mixte: sorted.filter(r => r.receiptType === 'Mixte'),
            Formation: sorted.filter(r => r.receiptType === 'Formation'),
            Other: sorted.filter(r => r.receiptType === 'Other')
        };
    }, [filteredReceipts]);

    const renderReceiptCard = (receipt: Receipt) => (
        <div key={receipt.id} className="bg-white rounded-lg border border-gray-100 shadow-sm hover:shadow-md transition-shadow flex flex-col h-full">
            <div className="p-2.5 flex-1">
                <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0">
                        <h3 className="font-bold text-xs leading-5 tracking-tight text-green-600 break-words">{receipt.receiptNumber}</h3>
                        <p className="text-[10px] text-gray-500 flex items-center gap-1">
                            <Calendar size={10} /> {new Date(receipt.date).toLocaleDateString('fr-FR')}{receipt.time ? ` · ${receipt.time}` : ''}
                        </p>
                    </div>
                    <div className="text-right shrink-0">
                        <div className="font-bold text-xs text-gray-800 whitespace-nowrap">{receipt.totalAmount.toFixed(2)} DH</div>
                        <span className={`px-1.5 py-px text-[9px] font-semibold rounded-full inline-block ${receipt.receiptType === 'Soutien' ? 'bg-blue-100 text-blue-800' : receipt.receiptType === 'Communication' ? 'bg-cyan-100 text-cyan-800' : receipt.receiptType === 'Mixte' ? 'bg-amber-100 text-amber-800' : receipt.receiptType === 'Formation' ? 'bg-green-100 text-green-800' : 'bg-purple-100 text-purple-800'}`}>
                            {receipt.receiptType === 'Soutien' ? 'Élève' : receipt.receiptType === 'Communication' ? 'Communication' : receipt.receiptType === 'Mixte' ? 'Mixte' : receipt.receiptType === 'Formation' ? 'Stagiaire' : 'Autre'}
                        </span>
                    </div>
                </div>
                <div className="mt-1.5 pt-1.5 border-t border-gray-100 text-xs space-y-0.5">
                    <p className="flex items-center gap-1.5 text-gray-800 font-semibold min-w-0"><User size={11} className="shrink-0 text-gray-400" /><span className="truncate">{receipt.issuedTo}</span></p>
                    <p className="flex items-center gap-1.5 text-gray-500 text-[10px]"><CreditCard size={10} className="shrink-0" /> {receipt.paymentMethod}</p>
                    {receipt.payment && <p className="text-[10px] text-gray-600">{receipt.items.map(i => i.description).join(' + ')}</p>}
                    {receipt.orphan && <p className="text-[10px] font-semibold text-amber-700">Inscription supprimée, argent encore compté</p>}
                </div>
            </div>
            <div className="border-t border-gray-100 px-1 py-0.5 flex justify-around">
                <button onClick={() => setViewingReceipt(receipt)} className="p-1.5 text-green-600 hover:bg-green-50 rounded-lg" title="Voir"><Eye size={14} /></button>
                <button onClick={() => handlePrint(receipt)} className="p-1.5 text-gray-600 hover:bg-gray-100 rounded-lg" title="Imprimer"><Printer size={14} /></button>
                {!receipt.byInstallments && !receipt.payment && !receipt.frozen && <button onClick={() => {
                        setEditingReceipt(receipt);
                        setFormData({
                            date: receipt.date,
                            time: receipt.time || new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
                            receiptNumber: receipt.receiptNumber,
                            issuedTo: receipt.issuedTo,
                            phoneNumber: receipt.phoneNumber || '',
                            studentId: receipt.studentId,
                            items: receipt.items,
                            amountPaid: String(receipt.amountPaid),
                            paymentMethod: receipt.paymentMethod,
                            receiptType: receipt.receiptType,
                            checkNumber: receipt.checkNumber || '',
                            notes: receipt.notes || '',
                        });
                        setView('form');
                    }} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg" title="Modifier"><Edit size={14} /></button>}
                {!receipt.payment && <button onClick={() => setDeleting(receipt)} className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg" title="Supprimer"><Trash2 size={14} /></button>}
            </div>
        </div>
    );

    const renderListView = () => (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <h1 className="text-3xl phone:text-2xl font-bold text-gray-800">Reçus</h1>
                <Button onClick={() => {
                    const defaultType = 'Soutien';
                    setFormData({
                        ...initialFormState,
                        receiptType: defaultType,
                        receiptNumber: AUTO_NUMBER
                    });
                    setView('form');
                }} className="w-full sm:w-auto flex items-center gap-2">
                    <PlusCircle size={18} /> Nouveau Reçu
                </Button>
            </div>

            <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
                <div className="flex flex-col md:flex-row gap-3">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                        <input
                            type="text"
                            placeholder="Rechercher un élève, un stagiaire ou un n° de reçu (toutes dates)…"
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 border-2 border-gray-200 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-200"
                        />
                    </div>
                    <select value={filterType} onChange={e => setFilterType(e.target.value as any)} className="px-3 py-2 border-2 border-gray-200 rounded-lg text-sm">
                        <option value="all">Tous les types</option>
                        <option value="Soutien">Élèves (soutien)</option>
                        <option value="Communication">Élèves (communication)</option>
                        <option value="Mixte">Mixte (soutien + communication)</option>
                        <option value="Formation">Stagiaires (formation)</option>
                        <option value="Other">Autres</option>
                    </select>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {([["Aujourd'hui", () => { setFilterDate(localDay()); setFilterMonth(''); }, !searchTerm && filterDate === localDay()],
                       ['Hier', () => { setFilterDate(localDay(-1)); setFilterMonth(''); }, !searchTerm && filterDate === localDay(-1)],
                       ['Ce mois', () => { setFilterDate(''); setFilterMonth(localDay().slice(0, 7)); }, !searchTerm && !filterDate && filterMonth === localDay().slice(0, 7)],
                       ['Tous', () => { setFilterDate(''); setFilterMonth(''); }, !searchTerm && !filterDate && !filterMonth]] as const).map(([label, act, on]) => (
                        <button key={label} onClick={() => { setSearchTerm(''); act(); }} className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${on ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>{label}</button>
                    ))}
                    <div className="relative">
                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
                        <input type="date" value={filterDate} onChange={e => { setSearchTerm(''); setFilterDate(e.target.value); setFilterMonth(''); }} className="pl-9 pr-3 py-1.5 border-2 border-gray-100 rounded-lg text-sm" title="Choisir une date" />
                    </div>
                    <input type="month" value={filterMonth} onChange={e => { setSearchTerm(''); setFilterMonth(e.target.value); setFilterDate(''); }} className="px-3 py-1.5 border-2 border-gray-100 rounded-lg text-sm" title="Choisir un mois" />
                </div>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-bold text-gray-800">{periodLabel}</h2>
                <p className="text-sm text-gray-600"><b>{filteredReceipts.length}</b> reçu{filteredReceipts.length > 1 ? 's' : ''} · Total <b className="text-green-700">{filteredTotal.toFixed(2)} DH</b></p>
            </div>

            <div className="space-y-8 phone:space-y-5">
                {/* Soutien Section */}
                {organizedReceipts.Soutien.length > 0 && (
                    <div>
                        <div className="flex items-center gap-2 mb-4 border-l-4 border-blue-500 pl-3">
                            <h2 className="text-xl font-bold text-gray-800">Soutien Scolaire</h2>
                            <span className="bg-blue-100 text-blue-800 text-xs font-medium px-2.5 py-0.5 rounded-full">
                                {organizedReceipts.Soutien.length}
                            </span>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-2.5 items-stretch">
                            {organizedReceipts.Soutien.map(receipt => renderReceiptCard(receipt))}
                        </div>
                    </div>
                )}

                {/* Communication Section */}
                {organizedReceipts.Communication.length > 0 && (
                    <div>
                        <div className="flex items-center gap-2 mb-4 border-l-4 border-cyan-500 pl-3">
                            <h2 className="text-xl font-bold text-gray-800">Communication (langues)</h2>
                            <span className="bg-cyan-100 text-cyan-800 text-xs font-medium px-2.5 py-0.5 rounded-full">
                                {organizedReceipts.Communication.length}
                            </span>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-2.5 items-stretch">
                            {organizedReceipts.Communication.map(receipt => renderReceiptCard(receipt))}
                        </div>
                    </div>
                )}

                {/* Reçu mixte: Soutien + Communication on one registration */}
                {organizedReceipts.Mixte.length > 0 && (
                    <div>
                        <div className="flex items-center gap-2 mb-4 border-l-4 border-amber-500 pl-3">
                            <h2 className="text-xl font-bold text-gray-800">Mixte (Soutien + Communication)</h2>
                            <span className="bg-amber-100 text-amber-800 text-xs font-medium px-2.5 py-0.5 rounded-full">
                                {organizedReceipts.Mixte.length}
                            </span>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-2.5 items-stretch">
                            {organizedReceipts.Mixte.map(receipt => renderReceiptCard(receipt))}
                        </div>
                    </div>
                )}

                {/* Formation Pro Section */}
                {organizedReceipts.Formation.length > 0 && (
                    <div>
                        <div className="flex items-center gap-2 mb-4 border-l-4 border-green-500 pl-3">
                            <h2 className="text-xl font-bold text-gray-800">Formation Pro</h2>
                            <span className="bg-green-100 text-green-800 text-xs font-medium px-2.5 py-0.5 rounded-full">
                                {organizedReceipts.Formation.length}
                            </span>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-2.5 items-stretch">
                            {organizedReceipts.Formation.map(receipt => renderReceiptCard(receipt))}
                        </div>
                    </div>
                )}

                {/* Other Section */}
                {organizedReceipts.Other.length > 0 && (
                    <div>
                        <div className="flex items-center gap-2 mb-4 border-l-4 border-purple-500 pl-3">
                            <h2 className="text-xl font-bold text-gray-800">Autres Reçus</h2>
                            <span className="bg-purple-100 text-purple-800 text-xs font-medium px-2.5 py-0.5 rounded-full">
                                {organizedReceipts.Other.length}
                            </span>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-2.5 items-stretch">
                            {organizedReceipts.Other.map(receipt => renderReceiptCard(receipt))}
                        </div>
                    </div>
                )}

                {filteredReceipts.length === 0 && (
                    <div className="text-center py-12">
                        <FileText size={64} className="mx-auto text-gray-300 mb-4" />
                        <p className="text-gray-500 text-lg">{searchTerm.trim() ? 'Aucun reçu trouvé' : 'Aucun reçu pour cette période'}</p>
                        {!searchTerm.trim() && filterDate && <p className="text-sm text-gray-400 mt-1">Utilisez « Tous », une autre date, ou cherchez un nom.</p>}
                    </div>
                )}
            </div>
        </div>
    );

    const renderFormView = () => (
        <div className="space-y-6">
            <button
                onClick={() => { setView('list'); setEditingReceipt(null); setFormData(initialFormState); }}
                className="flex items-center gap-2 text-gray-600 hover:text-green-600 font-medium"
            >
                <ArrowLeft size={18} /> Retour aux reçus
            </button>

            <form onSubmit={handleFormSubmit} className="bg-white rounded-2xl shadow-xl overflow-hidden">
                <div className="p-6 phone:p-4 bg-gradient-to-r from-green-600 to-emerald-600 text-white">
                    <h1 className="text-3xl phone:text-2xl font-bold">{editingReceipt ? 'Modifier le Reçu' : 'Nouveau Reçu'}</h1>
                    <p className="opacity-90 mt-1">Remplissez les informations du reçu</p>
                </div>

                <div className="p-6 phone:p-4 space-y-8 phone:space-y-5">
                    {/* Receipt Type */}
                    <div className="border-2 border-green-200 rounded-lg p-6 phone:p-4">
                        <h3 className="font-bold text-lg text-green-600 mb-4">Type de Reçu</h3>
                        <div className="grid grid-cols-5 phone:grid-cols-2 gap-4 phone:gap-2">
                            {[
                                { value: 'Soutien', label: 'Soutien', icon: <GraduationCap size={24} /> },
                                { value: 'Communication', label: 'Communication', icon: <Languages size={24} /> },
                                { value: 'Mixte', label: 'Mixte', icon: <Layers size={24} /> },
                                { value: 'Formation', label: 'Formation Pro', icon: <FileText size={24} /> },
                                { value: 'Other', label: 'Autre', icon: <CheckCircle size={24} /> },
                            ].map(type => (
                                <label
                                    key={type.value}
                                    className={`flex flex-col items-center justify-center gap-2 p-4 phone:px-1 phone:text-sm phone:text-center border-2 rounded-lg cursor-pointer transition-all ${formData.receiptType === type.value
                                        ? 'border-green-500 bg-green-50 text-green-600'
                                        : 'border-gray-200 hover:border-green-300'
                                        }`}
                                >
                                    <input
                                        type="radio"
                                        name="receiptType"
                                        value={type.value}
                                        checked={formData.receiptType === type.value}
                                        onChange={e => {
                                            const newType = e.target.value as any;
                                            setFormData({
                                                ...formData,
                                                receiptType: newType,
                                                items: [{ description: '', amount: 0 }],
                                                amountPaid: ''
                                            });
                                        }}
                                        className="sr-only"
                                    />
                                    {type.icon}
                                    <span className="font-semibold text-sm">{type.label}</span>
                                </label>
                            ))}
                        </div>
                    </div>

                    {/* General Information */}
                    <div className="border-2 border-indigo-200 rounded-lg p-6 phone:p-4">
                        <h3 className="font-bold text-lg text-indigo-600 mb-4">Informations Générales</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 phone:gap-4">
                            <div className="relative">
                                <label className="block text-sm font-medium text-gray-700 mb-2">Client *</label>
                                <div className="relative">
                                    <input
                                        type="text"
                                        value={formData.issuedTo || studentSearchSubTerm}
                                        onChange={e => {
                                            setStudentSearchSubTerm(e.target.value);
                                            setFormData({ ...formData, issuedTo: e.target.value });
                                            setShowStudentDropdown(true);
                                        }}
                                        onFocus={() => setShowStudentDropdown(true)}
                                        placeholder="Rechercher un étudiant..."
                                        className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-200"
                                        required
                                    />
                                    {showStudentDropdown && filteredStudents.length > 0 && (
                                        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-xl max-h-60 overflow-y-auto">
                                            {filteredStudents.map(student => (
                                                <div
                                                    key={student.id}
                                                    className="px-4 py-3 hover:bg-green-50 cursor-pointer border-b last:border-0 transition-colors"
                                                    onClick={() => {
                                                        const name = `${student.name} ${student.surname}`;
                                                        const phone = student.phone || student.parentPhone || '';

                                                        let newItems: ReceiptItem[] = [{ description: '', amount: 0 }];
                                                        if (formData.receiptType === 'Formation') {
                                                            const formationsInscriptions = student.inscriptions?.filter((i: any) => i.type === 'FORMATION');
                                                            if (formationsInscriptions && formationsInscriptions.length > 0) {
                                                                newItems = formationsInscriptions.map((i: any) => ({
                                                                    description: `Formation: ${i.category || 'N/A'}`,
                                                                    amount: i.amount || 0,
                                                                    source: { type: 'inscription', inscriptionId: i.id }
                                                                }));
                                                            }
                                                        } else if (formData.receiptType === 'Soutien' || formData.receiptType === 'Communication' || formData.receiptType === 'Mixte') {
                                                            const wanted = formData.receiptType === 'Communication' ? 'COMMUNICATION' : formData.receiptType === 'Mixte' ? 'MIXTE' : 'SOUTIEN';
                                                            const soutienInscriptions = student.inscriptions?.filter((i: any) => i.type === wanted);
                                                            if (soutienInscriptions && soutienInscriptions.length > 0) {
                                                                newItems = soutienInscriptions.map((i: any) => ({
                                                                    description: `${formData.receiptType}: ${i.category || 'N/A'}`,
                                                                    amount: i.amount || 0,
                                                                    source: { type: 'inscription', inscriptionId: i.id }
                                                                }));
                                                            }
                                                        }

                                                        const total = newItems.reduce((acc, item) => acc + item.amount, 0);

                                                        setFormData({
                                                            ...formData,
                                                            issuedTo: name,
                                                            phoneNumber: phone,
                                                            studentId: student.id,
                                                            items: newItems,
                                                            amountPaid: total > 0 ? String(total) : ''
                                                        });
                                                        setStudentSearchSubTerm('');
                                                        setShowStudentDropdown(false);
                                                    }}
                                                >
                                                    <div className="font-bold text-gray-800">{student.name} {student.surname}</div>
                                                    <div className="text-xs text-gray-500 flex items-center gap-2 mt-1">
                                                        <Phone size={12} /> {student.phone || student.parentPhone || 'Pas de téléphone'}
                                                        <span className="mx-1">•</span>
                                                        <GraduationCap size={12} /> {student.schoolLevel || 'N/A'}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                    {showStudentDropdown && studentSearchSubTerm && filteredStudents.length === 0 && (
                                        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-xl p-4 text-center text-gray-500 text-sm">
                                            Aucun étudiant trouvé pour ce type
                                        </div>
                                    )}
                                </div>
                                {showStudentDropdown && (
                                    <div
                                        className="fixed inset-0 z-0"
                                        onClick={() => setShowStudentDropdown(false)}
                                    />
                                )}
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Téléphone</label>
                                <input
                                    type="tel"
                                    value={formData.phoneNumber}
                                    onChange={e => setFormData({ ...formData, phoneNumber: e.target.value })}
                                    className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-200"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Date *</label>
                                <input
                                    type="date"
                                    value={formData.date}
                                    onChange={e => setFormData({ ...formData, date: e.target.value })}
                                    className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-200"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Heure</label>
                                <input
                                    type="time"
                                    value={formData.time}
                                    onChange={e => setFormData({ ...formData, time: e.target.value })}
                                    className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-200"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Numéro de Reçu *</label>
                                <input
                                    type="text"
                                    value={formData.receiptNumber}
                                    readOnly
                                    className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-200"
                                    required
                                />
                            </div>
                        </div>
                    </div>

                    {/* Items */}
                    <div className="border-2 border-teal-200 rounded-lg p-6 phone:p-4">
                        <h3 className="font-bold text-lg text-teal-600 mb-4">Articles et Services</h3>
                        <div className="space-y-4">
                            {formData.items.map((item, index) => (
                                <div key={index} className="p-4 border rounded-lg bg-gray-50 relative group">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-medium mb-1">Description</label>
                                            <input
                                                type="text"
                                                value={item.description}
                                                onChange={e => handleItemChange(index, 'description', e.target.value)}
                                                className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-200"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium mb-1">Montant (DH)</label>
                                            <input
                                                type="number"
                                                value={item.amount || ''}
                                                onChange={e => handleItemChange(index, 'amount', e.target.value)}
                                                className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-200"
                                                step="0.01"
                                            />
                                        </div>
                                    </div>
                                    {formData.items.length > 1 && (
                                        <button
                                            type="button"
                                            onClick={() => removeItem(index)}
                                            className="absolute -top-2 -right-2 p-1.5 bg-red-500 text-white rounded-full hover:bg-red-600 transition-all opacity-0 group-hover:opacity-100"
                                        >
                                            <X size={14} />
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                        <button
                            type="button"
                            onClick={addItem}
                            className="mt-4 text-sm font-medium text-green-600 hover:underline flex items-center gap-1"
                        >
                            <PlusCircle size={14} /> Ajouter un article
                        </button>
                    </div>

                    {/* Payment */}
                    <div className="border-2 border-amber-200 rounded-lg p-6 phone:p-4">
                        <h3 className="font-bold text-lg text-amber-600 mb-4">Paiement et Résumé</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 phone:gap-5">
                            <div className="space-y-6">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Mode de Paiement</label>
                                    <select
                                        value={formData.paymentMethod}
                                        onChange={e => setFormData({ ...formData, paymentMethod: e.target.value as any })}
                                        className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-200"
                                    >
                                        <option value="Cash">Espèces</option>
                                        <option value="Check">Chèque</option>
                                    </select>
                                </div>
                                {formData.paymentMethod === 'Check' && (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">Numéro de Chèque</label>
                                        <input
                                            type="text"
                                            value={formData.checkNumber}
                                            onChange={e => setFormData({ ...formData, checkNumber: e.target.value })}
                                            className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-200"
                                        />
                                    </div>
                                )}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Montant Payé (DH)</label>
                                    <input
                                        type="number"
                                        value={formData.amountPaid}
                                        onChange={e => setFormData({ ...formData, amountPaid: e.target.value })}
                                        className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-200"
                                        step="0.01"
                                        placeholder={totalAmount.toFixed(2)}
                                    />
                                </div>
                            </div>
                            <div className="bg-gray-100 p-6 phone:p-4 rounded-lg space-y-3 flex flex-col justify-center">
                                <div className="flex justify-between items-baseline">
                                    <span className="text-gray-600">Total</span>
                                    <span className="font-bold text-lg text-gray-800">{totalAmount.toFixed(2)} DH</span>
                                </div>
                                <div className="flex justify-between items-baseline">
                                    <span className="text-gray-600">Montant Payé</span>
                                    <span className="font-bold text-lg text-green-600">{(parseFloat(formData.amountPaid) || 0).toFixed(2)} DH</span>
                                </div>
                                <div className="border-t-2 border-dashed my-2"></div>
                                <div className="flex justify-between items-baseline">
                                    <span className="font-bold text-gray-800">Reste</span>
                                    <span className="font-bold text-2xl text-green-600">
                                        {(totalAmount - (parseFloat(formData.amountPaid) || 0)).toFixed(2)} DH
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="p-6 phone:p-4 bg-gray-50 border-t flex justify-between items-center">
                    <button
                        type="button"
                        onClick={() => { setView('list'); setEditingReceipt(null); setFormData(initialFormState); }}
                        className="px-6 phone:px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 font-medium transition-colors"
                    >
                        Annuler
                    </button>
                    <button
                        type="submit"
                        className="px-6 phone:px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium transition-colors"
                    >
                        Enregistrer le Reçu
                    </button>
                </div>
            </form>
        </div>
    );

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-4 phone:p-0 phone:bg-none">
            <div className="max-w-7xl mx-auto">
                {view === 'list' ? renderListView() : renderFormView()}



                {deleting && <DeleteWithMoneyDialog title="Supprimer ce reçu et son inscription ?" name={`${deleting.issuedTo} · ${deleting.receiptNumber}`}
                    getMoney={async () => (await api.get(`/inscriptions/${deleting.id}/money`)).data.data.amount}
                    lockedMessage={deleting.receiptType === 'Formation' ? undefined : "Ce montant reste dans les comptes. Pour le retirer, supprimez l'élève depuis Élèves."}
                    onConfirm={async removeMoney => {
                        if (deleting.receiptType === 'Formation' && deleting.studentId) await deleteFormationInscription(String(deleting.id), deleting.studentId, removeMoney);
                        else await api.delete(`/inscriptions/${deleting.id}`);
                        await loadReceipts();
                    }}
                    onClose={() => setDeleting(null)} />}

                {/* View Receipt Modal */}
                {viewingReceipt && (
                    <div className="sheet fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                        <div className={`bg-white rounded-lg shadow-2xl w-full overflow-hidden flex flex-col max-h-[90vh] max-w-4xl`}>
                            <div className="flex justify-between items-center p-4 border-b">
                                <h2 className="text-lg font-bold text-gray-900">Aperçu du Reçu</h2>
                                <button onClick={() => setViewingReceipt(null)} className="text-gray-400 hover:text-gray-600">
                                    <X size={24} />
                                </button>
                            </div>

                            <div className="overflow-auto p-4 bg-gray-100">
                                <iframe
                                    title="Aperçu du reçu"
                                    srcDoc={buildSoutienReceiptHtml({ ...viewingReceipt, items: printedItems(viewingReceipt), receiptTitle: titleOf(viewingReceipt) }, schoolProfile)}
                                    style={{ width: '794px', height: '559px', border: 0, background: '#fff' }}
                                />
                            </div>

                            <div className="p-4 border-t bg-gray-50 flex gap-3">
                                <button
                                    onClick={() => handlePrint(viewingReceipt)}
                                    className="flex-1 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 font-medium transition-colors"
                                >
                                    <Printer size={18} /> Imprimer
                                </button>
                                <button
                                    onClick={() => setViewingReceipt(null)}
                                    className="flex-1 bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 px-4 py-2 rounded-lg font-medium transition-colors"
                                >
                                    Fermer
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
