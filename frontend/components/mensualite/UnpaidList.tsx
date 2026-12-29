'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, MessageCircle, Printer, Search, Wallet, X } from 'lucide-react';
import { tuitionsService, type UnpaidStudent } from '@/lib/services/tuitions';
import { formatMonth } from '@/lib/academicMonths';
import { waLink } from '@/lib/whatsapp';
import { useSchoolProfile } from '@/hooks/useSchoolProfile';
import PaymentChecklist from './PaymentChecklist';
import InstallmentPayment from '@/components/formation/InstallmentPayment';

const now = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
export const fullName = (s: UnpaidStudent) => `${s.name} ${s.surname}`.trim();
const sum = (lines: { remaining: number }[]) => lines.reduce((t, l) => t + l.remaining, 0);

// "Octobre 2026 : 300 DH (Maths, Physique)", one entry per month
export const byMonth = (lines: UnpaidStudent['lines']) =>
    Array.from(new Set(lines.map(l => l.month))).map(month => {
        const own = lines.filter(l => l.month === month);
        return { month, amount: sum(own), subjects: own.map(l => l.subject).join(', ') };
    });

export const reminderText = (s: UnpaidStudent, school: string) => {
    const detail = byMonth(s.lines).map(m => `- ${formatMonth(m.month)} : ${m.amount} DH (${m.subjects})`).join('\n');
    return `Bonjour,\n${school} vous rappelle les mensualités à régler pour ${fullName(s)} :\n${detail}\nTotal : ${s.totalDue} DH\n`
        + "Si vous avez déjà payé, merci de ne pas tenir compte de ce message.\n\n"
        + `السلام عليكم، نذكّركم بأداء الواجب الشهري الخاص بـ ${fullName(s)}. المجموع: ${s.totalDue} درهم.\n`
        + 'إذا سبق لكم الأداء، المرجو عدم أخذ هذه الرسالة بعين الاعتبار. شكرا لكم.';
};

// Everything one student owes (trainings paid by months, then monthly subjects), with the form to receive it
export function PayStudentModal({ student, onClose }: { student: UnpaidStudent; onClose: () => void }) {
    const inscriptionIds = Array.from(new Set(student.lines.flatMap(l => (l.inscriptionId ? [l.inscriptionId] : []))));
    return (
        <div className="!mt-0 sheet fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                <div className="flex justify-between items-center px-6 phone:px-4 py-4 border-b border-gray-200 sticky top-0 bg-white z-10">
                    <h2 className="text-lg font-bold text-gray-900">Encaisser : {fullName(student)}</h2>
                    <button onClick={onClose} aria-label="Fermer" className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
                </div>
                <div className="p-6 phone:p-4 space-y-5">
                    {inscriptionIds.map(id => <InstallmentPayment key={id} inscriptionId={id} studentName={fullName(student)} />)}
                    {student.lines.some(l => !l.inscriptionId) && <PaymentChecklist studentId={student.studentId} studentName={fullName(student)} />}
                </div>
            </div>
        </div>
    );
}

export default function UnpaidList() {
    const { profile } = useSchoolProfile();
    const [students, setStudents] = useState<UnpaidStudent[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [groupId, setGroupId] = useState('');
    const [lateOnly, setLateOnly] = useState(false);
    const [paying, setPaying] = useState<UnpaidStudent | null>(null);

    const load = useCallback(async () => {
        try {
            setStudents(await tuitionsService.getUnpaid());
            setError('');
        } catch (e: any) {
            setError(e?.response?.data?.message || 'Impossible de charger les impayés');
        } finally {
            setLoading(false);
        }
    }, []);
    useEffect(() => { load(); }, [load]);

    const month = now();
    const groups = useMemo(() => {
        const all = new Map(students.flatMap(s => s.groups).map(g => [g.id, g.name]));
        return Array.from(all).sort((a, b) => a[1].localeCompare(b[1]));
    }, [students]);

    const shown = useMemo(() => {
        const q = search.trim().toLowerCase();
        return students
            // "En retard" leaves the current month out of the amounts too
            .map(s => { if (!lateOnly) return s; const lines = s.lines.filter(l => l.month < month); return { ...s, lines, totalDue: sum(lines) }; })
            .filter(s => s.totalDue > 0
                && (!groupId || s.groups.some(g => g.id === groupId))
                && (!q || `${fullName(s)} ${s.parentName || ''} ${s.phone || ''}`.toLowerCase().includes(q)))
            .sort((a, b) => b.totalDue - a.totalDue);
    }, [students, search, groupId, lateOnly, month]);

    const late = sum(shown.flatMap(s => s.lines.filter(l => l.month < month)));

    const reminded = (id: string) => {
        tuitionsService.markReminded(id)
            .then(({ lastReminderAt }) => setStudents(prev => prev.map(s => (s.studentId === id ? { ...s, lastReminderAt } : s))))
            .catch(() => { /* the message is open anyway */ });
    };

    const stats = [
        { label: 'Élèves', value: String(shown.length), cls: 'text-gray-800' },
        { label: 'Total à encaisser', value: `${sum(shown.map(s => ({ remaining: s.totalDue })))} DH`, cls: 'text-red-600' },
        { label: 'Dont mois passés', value: `${late} DH`, cls: 'text-orange-600' },
    ];

    return (
        <div className="p-6 phone:p-0 space-y-6">
            <div className="flex items-center justify-between phone:flex-wrap phone:gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Impayés</h1>
                    <p className="text-gray-500 mt-1">Mensualités du soutien non réglées, jusqu&apos;à {formatMonth(month)}</p>
                </div>
                <button onClick={() => window.print()} className="print:hidden flex items-center gap-2 px-4 py-2 border border-gray-200 bg-white text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50">
                    <Printer size={18} /> Imprimer
                </button>
            </div>

            <div className="grid grid-cols-3 gap-4 phone:gap-2">
                {stats.map(s => (
                    <div key={s.label} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 phone:p-3">
                        <p className="text-sm phone:text-xs text-gray-500">{s.label}</p>
                        <p className={`text-2xl phone:text-base font-bold mt-1 ${s.cls}`}>{s.value}</p>
                    </div>
                ))}
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 phone:p-4 space-y-4">
                <div className="flex flex-wrap items-center gap-3 print:hidden">
                    <div className="relative flex-1 min-w-[200px]">
                        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Élève, parent ou téléphone…"
                            className="w-full pl-10 pr-4 py-2 border-2 border-gray-200 rounded-lg" />
                    </div>
                    <select value={groupId} onChange={e => setGroupId(e.target.value)} aria-label="Groupe" className="px-4 py-2 border-2 border-gray-200 rounded-lg phone:w-full">
                        <option value="">Tous les groupes</option>
                        {groups.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                    </select>
                    <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                        <input type="checkbox" checked={lateOnly} onChange={e => setLateOnly(e.target.checked)} className="rounded" />
                        Mois passés seulement
                    </label>
                </div>

                {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg">{error}</div>}
                {loading && <p className="text-gray-500">Chargement...</p>}

                {!loading && !error && shown.length === 0 && (
                    <div className="text-center py-10 text-gray-500">
                        <CheckCircle2 size={36} className="mx-auto mb-2 text-green-500" />
                        {students.length ? 'Aucun impayé pour ce filtre' : 'Toutes les mensualités sont réglées'}
                    </div>
                )}

                {shown.length > 0 && (
                    <div className="overflow-x-auto">
                        <table className="table-cards w-full">
                            <thead className="bg-gray-50 border-b border-gray-100 text-sm text-gray-600">
                                <tr>
                                    <th className="text-left py-3 px-4 font-semibold">Élève</th>
                                    <th className="text-left py-3 px-4 font-semibold">Mois non réglés</th>
                                    <th className="text-right py-3 px-4 font-semibold">Reste</th>
                                    <th className="text-left py-3 px-4 font-semibold">Parent</th>
                                    <th className="text-right py-3 px-4 font-semibold print:hidden">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {shown.map(s => {
                                    const link = waLink(s.phone, reminderText(s, profile.schoolName));
                                    return (
                                        <tr key={s.studentId} className="align-top">
                                            <td data-title className="py-3 px-4">
                                                <span className="font-medium text-gray-800">{fullName(s)}</span>
                                                <span className="block text-xs font-normal text-gray-500">{[s.schoolLevel, ...s.groups.map(g => g.name)].filter(Boolean).join(' · ') || 'Sans groupe'}</span>
                                            </td>
                                            <td data-label="Mois" className="py-3 px-4 text-sm text-gray-600">
                                                <div className="space-y-0.5">
                                                    {byMonth(s.lines).map(m => (
                                                        <p key={m.month} title={m.subjects} className={m.month < month ? 'text-orange-700' : ''}>
                                                            {formatMonth(m.month)} : <b>{m.amount} DH</b>
                                                        </p>
                                                    ))}
                                                </div>
                                            </td>
                                            <td data-label="Reste" className="py-3 px-4 text-right font-bold text-red-600 whitespace-nowrap">{s.totalDue} DH</td>
                                            <td data-label="Parent" className="py-3 px-4 text-sm text-gray-600">
                                                <div>
                                                    {s.parentName && <p>{s.parentName}</p>}
                                                    {s.phone ? <p dir="ltr" className="text-left phone:text-right">{s.phone}</p> : <p className="text-orange-600">Pas de téléphone</p>}
                                                    {s.lastReminderAt && <p className="text-xs text-gray-400">Rappel le {new Date(s.lastReminderAt).toLocaleDateString('fr-FR')}</p>}
                                                </div>
                                            </td>
                                            <td data-label="Actions" className="py-3 px-4 print:hidden">
                                                <div className="flex justify-end flex-wrap gap-2">
                                                    {link && (
                                                        <a href={link} target="_blank" rel="noopener noreferrer" onClick={() => reminded(s.studentId)}
                                                            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-medium">
                                                            <MessageCircle size={16} /> Rappeler
                                                        </a>
                                                    )}
                                                    <button onClick={() => setPaying(s)} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
                                                        <Wallet size={16} /> Encaisser
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                {shown.length > 0 && (
                    <p className="text-xs text-gray-400 flex items-start gap-1.5 print:hidden">
                        <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                        « Rappeler » ouvre WhatsApp avec le message prêt : relisez-le, puis envoyez-le.
                    </p>
                )}
            </div>

            {paying && <PayStudentModal student={paying} onClose={() => { setPaying(null); load(); }} />}
        </div>
    );
}
