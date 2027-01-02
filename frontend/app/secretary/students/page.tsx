'use client';
import StudentCardButton from '@/components/cards/StudentCardButton';
import ShareProfileButton from '@/components/profile/ShareProfileButton';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { DEPT_TABS, deptFromParam, inDepartment } from '@/lib/departments';
import {
    Plus,
    Search,
    Filter,
    Download,
    Users,
    GraduationCap,
    Edit,
    Phone,
    Mail,
    User as UserIcon,
    Shield,
    Calendar,
    ArrowRight,
    BookOpen,
    History,
    X,
    Wallet,
    FileText,
    PlusCircle,
    Printer
} from 'lucide-react';
import { getStudents, getStudentById } from '@/lib/services/students';
import { createPayment } from '@/lib/services/payments';
import AddStudentForm from '@/components/forms/AddStudentForm';
import { esc } from '@/lib/printSoutienReceipt';
import { useSchoolProfile } from '@/hooks/useSchoolProfile';
import { printPaymentReceipt } from '@/lib/printPaymentReceipt';

// Élèves by department: ?dept=COMMUNICATION, ?dept=ALL, Soutien scolaire by default
export default function SecretaryStudentsPage() {
    return (
        <Suspense fallback={null}>
            <SecretaryStudentsPageContent />
        </Suspense>
    );
}

const BASE = '/secretary/students';

function SecretaryStudentsPageContent() {
    const router = useRouter();
    const params = useSearchParams();
    const dept = deptFromParam(params.get('dept'));
    const { profile: schoolProfile } = useSchoolProfile();
    const [students, setStudents] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState(params.get('q') || ''); // ?q= from the dashboard and top bar searches
    const urlQuery = params.get('q');
    useEffect(() => { if (urlQuery) setSearchQuery(urlQuery); }, [urlQuery]);
    const [filterLevel, setFilterLevel] = useState('ALL');
    const [isAddMode, setIsAddMode] = useState(false);
    const [editingStudent, setEditingStudent] = useState<any | null>(null);

    const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
    const [historyStudent, setHistoryStudent] = useState<any>(null);
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);
    const [showAddPaymentForm, setShowAddPaymentForm] = useState(false);
    const [isAddingPayment, setIsAddingPayment] = useState(false);
    const [newPayment, setNewPayment] = useState({
        date: new Date().toISOString().slice(0, 10),
        amount: '',
        method: 'CASH' as 'CASH' | 'CHECK',
        note: '',
    });

    useEffect(() => {
        fetchStudents();
    }, []);

    const fetchStudents = async () => {
        setIsLoading(true);
        try {
            const data = await getStudents();
            setStudents(data);
        } catch (error) {
            console.error('Failed to fetch students:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleEdit = (student: any) => {
        setEditingStudent(student);
        setIsAddMode(true);
    };

    const handleCloseAddView = () => {
        setIsAddMode(false);
        setEditingStudent(null);
    };

    const handleStudentAdded = () => {
        fetchStudents();
        handleCloseAddView();
    };

    const handleOpenHistory = async (student: any) => {
        setIsHistoryModalOpen(true);
        setIsLoadingHistory(true);
        try {
            const full = await getStudentById(student.id);
            setHistoryStudent(full);
        } catch (error) {
            console.error('Failed to fetch payment history:', error);
            setHistoryStudent(student);
        } finally {
            setIsLoadingHistory(false);
        }
    };

    const handleCloseHistory = () => {
        setIsHistoryModalOpen(false);
        setHistoryStudent(null);
        setShowAddPaymentForm(false);
        setNewPayment({ date: new Date().toISOString().slice(0, 10), amount: '', method: 'CASH', note: '' });
    };

    const handleAddPayment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!historyStudent) return;
        const amount = parseFloat(newPayment.amount);
        if (!amount || amount <= 0) return;

        setIsAddingPayment(true);
        try {
            const payment = await createPayment({
                studentId: historyStudent.id,
                amount,
                method: newPayment.method,
                date: newPayment.date,
                note: newPayment.note.trim() || undefined,
            });
            const full = await getStudentById(historyStudent.id);
            setHistoryStudent(full);
            setNewPayment({ date: new Date().toISOString().slice(0, 10), amount: '', method: 'CASH', note: '' });
            setShowAddPaymentForm(false);
            printPaymentReceipt(payment, historyStudent, schoolProfile);
        } catch (error) {
            console.error('Failed to add payment:', error);
            alert("Échec de l'enregistrement du paiement");
        } finally {
            setIsAddingPayment(false);
        }
    };

    // Reconciliation payments carry an internal "[recu:TYPE:studentId]" tag used
    // to match them up on the next save — strip it before showing to a human.
    const formatPaymentNote = (note?: string) => {
        if (!note) return '—';
        return note.replace(/^\[recu:[^\]]*\]\s*/, '') || '—';
    };

    const sortedHistoryPayments = (historyStudent?.payments || [])
        .slice()
        .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const handleExportHistoryPdf = () => {
        if (!historyStudent) return;
        const printWindow = window.open('', '_blank', 'width=800,height=600');
        if (!printWindow) return;

        const rows = sortedHistoryPayments.map((p: any) => `
            <tr>
                <td>${esc(historyStudent.name)} ${esc(historyStudent.surname)}</td>
                <td>${new Date(p.date).toLocaleDateString('fr-FR')}</td>
                <td>${Number(p.amount).toFixed(2)} MAD</td>
                <td>${p.method === 'CASH' ? 'Espèces' : p.method === 'CHECK' ? 'Chèque' : esc(p.method)}</td>
                <td>${esc(formatPaymentNote(p.note))}</td>
            </tr>
        `).join('');

        const total = sortedHistoryPayments.reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0);

        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Historique des paiements - ${esc(historyStudent.name)} ${esc(historyStudent.surname)}</title>
                <style>
                    body { font-family: Arial, sans-serif; padding: 24px; color: #1e293b; }
                    h1 { font-size: 18px; margin-bottom: 4px; }
                    p.sub { color: #64748b; margin-top: 0; margin-bottom: 20px; }
                    table { width: 100%; border-collapse: collapse; }
                    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; font-size: 13px; }
                    th { background: #f1f5f9; }
                    tfoot td { font-weight: bold; background: #f8fafc; }
                </style>
            </head>
            <body>
                <h1>Historique des paiements</h1>
                <p class="sub">${esc(historyStudent.name)} ${esc(historyStudent.surname)}</p>
                <table>
                    <thead>
                        <tr>
                            <th>Nom</th>
                            <th>Date</th>
                            <th>Montant</th>
                            <th>Mode</th>
                            <th>Explication</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                    <tfoot>
                        <tr>
                            <td colspan="2">Total</td>
                            <td colspan="3">${total.toFixed(2)} MAD</td>
                        </tr>
                    </tfoot>
                </table>
            </body>
            </html>
        `);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => printWindow.print(), 250);
    };

    const filteredStudents = students.filter(student => {
        const matchesSearch =
            student.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            student.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            student.parentName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            student.phone?.includes(searchQuery);
        const matchesLevel = filterLevel === 'ALL' || student.schoolLevel === filterLevel;
        return matchesSearch && matchesLevel && inDepartment(student, dept);
    });

    return (
        <div className="p-6 phone:p-0 space-y-6 animate-in fade-in duration-500">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-3xl phone:text-2xl font-bold text-slate-900 flex items-center gap-3">
                        <GraduationCap className="text-blue-600" size={32} />
                        {dept === 'COMMUNICATION' ? 'Élèves · Communication' : dept === 'ALL' ? 'Tous les élèves' : 'Élèves · Soutien scolaire'}
                    </h1>
                    <p className="text-slate-500 mt-1">Gérez les dossiers scolaires des étudiants</p>
                </div>

                {!isAddMode && (
                    <button
                        onClick={() => setIsAddMode(true)}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-6 phone:px-4 py-3 rounded-xl flex items-center gap-2 transition-all shadow-lg shadow-blue-500/20 font-bold"
                    >
                        <Plus size={20} />
                        Nouvel Élève
                    </button>
                )}
            </div>

            {/* Statistics Row */}
            {!isAddMode && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 phone:gap-4">
                    <div className="bg-white p-6 phone:p-4 rounded-2xl shadow-sm border border-slate-200 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                            <Users size={24} />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-slate-500">Total Élèves</p>
                            <p className="text-2xl font-black text-slate-900">{students.filter(s => inDepartment(s, dept)).length}</p>
                        </div>
                    </div>
                    <div className="bg-white p-6 phone:p-4 rounded-2xl shadow-sm border border-slate-200 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <Shield size={24} />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-slate-500">Élèves Actifs</p>
                            <p className="text-2xl font-black text-slate-900">
                                {students.filter(s => s.active && inDepartment(s, dept)).length}
                            </p>
                        </div>
                    </div>
                    <div className="bg-white p-6 phone:p-4 rounded-2xl shadow-sm border border-slate-200 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                            <GraduationCap size={24} />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-slate-500">Niveaux Gérés</p>
                            <p className="text-2xl font-black text-slate-900">3</p>
                        </div>
                    </div>
                </div>
            )}

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                {!isAddMode ? (
                    <>
                        {/* One list per department (a student in both appears in both) */}
                        <div className="px-4 pt-4 flex flex-wrap gap-2">
                            {DEPT_TABS.map(([d, label]) => (
                                <button key={d} type="button" onClick={() => router.push(d === 'SOUTIEN' ? BASE : `${BASE}?dept=${d}`)}
                                    className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors ${dept === d ? (d === 'COMMUNICATION' ? 'bg-cyan-600 text-white' : d === 'SOUTIEN' ? 'bg-blue-600 text-white' : 'bg-slate-700 text-white') : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}>
                                    {label} <span className="opacity-75">({students.filter(s => inDepartment(s, d)).length})</span>
                                </button>
                            ))}
                        </div>
                        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row gap-4">
                            <div className="relative flex-1">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                                <input
                                    type="text"
                                    placeholder="Rechercher par nom, email, téléphone..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-blue-500 transition-all font-medium"
                                />
                            </div>
                            <select
                                value={filterLevel}
                                onChange={(e) => setFilterLevel(e.target.value)}
                                className="px-4 py-2 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer font-medium"
                            >
                                <option value="ALL">Tous les niveaux</option>
                                <option value="PRIMAIRE">Primaire</option>
                                <option value="COLLEGE">Collège</option>
                                <option value="LYCEE">Lycée</option>
                                    <option value="AUTRE">Autre</option>
                            </select>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="table-cards w-full text-left">
                                <thead className="bg-slate-50/50 text-slate-500 font-bold text-xs uppercase tracking-wider">
                                    <tr>
                                        <th className="px-6 phone:px-4 py-4 flex items-center gap-2">
                                            <UserIcon size={14} /> Étudiant
                                        </th>
                                        <th className="px-6 phone:px-4 py-4">
                                            <div className="flex items-center gap-2">
                                                <GraduationCap size={14} /> Niveau
                                            </div>
                                        </th>
                                        <th className="px-6 phone:px-4 py-4">
                                            <div className="flex items-center gap-2">
                                                <Users size={14} /> Tuteur & Contact
                                            </div>
                                        </th>
                                        <th className="px-6 phone:px-4 py-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {isLoading ? (
                                        <tr>
                                            <td colSpan={4} className="px-6 phone:px-4 py-12 text-center text-slate-400">
                                                <div className="flex flex-col items-center gap-2">
                                                    <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                                                    Chargement...
                                                </div>
                                            </td>
                                        </tr>
                                    ) : filteredStudents.length === 0 ? (
                                        <tr>
                                            <td colSpan={4} className="px-6 phone:px-4 py-12 text-center text-slate-400">
                                                Aucun élève trouvé
                                            </td>
                                        </tr>
                                    ) : filteredStudents.map((student) => (
                                        <tr key={student.id} className="hover:bg-blue-50/30 transition-all duration-200 group border-b border-slate-50">
                                            <td data-title className="px-6 phone:px-4 py-5">
                                                <div className="flex items-center gap-4">
                                                    <div className="relative">
                                                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center font-bold text-lg shadow-sm group-hover:scale-105 transition-transform">
                                                            {student.name?.charAt(0).toUpperCase() || '?'}
                                                        </div>
                                                        <div className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white ${student.active ? 'bg-emerald-500' : 'bg-slate-300'}`}></div>
                                                    </div>
                                                    <div>
                                                        <div className="font-bold text-slate-900 text-base leading-tight">
                                                            {student.name || (
                                                                <button onClick={() => handleEdit(student)} className="text-slate-400 font-normal italic hover:text-blue-500 transition-colors">Non renseigné</button>
                                                            )} {student.surname}
                                                        </div>
                                                        <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-1">
                                                            <Mail size={12} className="text-slate-400" />
                                                            {student.email || (
                                                                <button onClick={() => handleEdit(student)} className="text-slate-300 italic hover:text-blue-500 transition-colors">Pas d'email</button>
                                                            )}
                                                        </div>
                                                        <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-1">
                                                            <Calendar size={10} />
                                                            Inscrit le {new Date(student.createdAt).toLocaleDateString()}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td data-label="Niveau" className="px-6 phone:px-4 py-5">
                                                <div className="flex flex-col gap-1.5 phone:items-end">
                                                    <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold tracking-wide border ${student.schoolLevel === 'LYCEE' ? 'bg-indigo-50 text-indigo-700 border-indigo-100' :
                                                        student.schoolLevel === 'COLLEGE' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                                                            student.schoolLevel === 'PRIMAIRE' ? 'bg-amber-50 text-amber-700 border-amber-100' :
                                                                'bg-slate-50 text-slate-400 border-slate-100 italic'
                                                        }`}>
                                                        {student.schoolLevel ? `${student.schoolLevel}${student.schoolYear ? ' · ' + student.schoolYear : ''}` : (
                                                            <button onClick={() => handleEdit(student)} className="hover:text-blue-500 transition-colors">Non renseigné</button>
                                                        )}
                                                    </span>
                                                    {student.subjects && Object.keys(student.subjects).length > 0 && (
                                                        <span className="text-[10px] text-indigo-500 font-bold flex items-center gap-1 ml-1 mt-1">
                                                            <BookOpen size={10} />
                                                            {Object.keys(student.subjects).length} Matière(s)
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td data-label="Tuteur & Contact" className="px-6 phone:px-4 py-5">
                                                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 inline-block min-w-[180px]">
                                                    <div className="flex items-center gap-2 mb-1.5">
                                                        <div className="w-6 h-6 rounded-lg bg-white flex items-center justify-center shadow-sm">
                                                            <UserIcon size={12} className="text-blue-500" />
                                                        </div>
                                                        <span className="font-bold text-slate-900 text-sm">
                                                            {student.parentName || (
                                                                <button onClick={() => handleEdit(student)} className="text-slate-400 font-normal italic hover:text-blue-500 transition-colors">Non renseigné</button>
                                                            )}
                                                        </span>
                                                        {student.parentRelation && (
                                                            <span className="text-[10px] bg-blue-100 px-1.5 py-0.5 rounded-md text-blue-600 font-black uppercase">
                                                                {student.parentRelation}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-2 text-xs text-slate-500">
                                                        <Phone size={12} className="text-slate-400" />
                                                        <span className="font-medium">
                                                            {student.parentPhone || (
                                                                <button onClick={() => handleEdit(student)} className="text-slate-300 italic hover:text-blue-500 transition-colors">Pas de téléphone</button>
                                                            )}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td data-label="Actions" className="px-6 phone:px-4 py-5 text-right">
                                                <div className="flex justify-end gap-1.5">
                                                    <StudentCardButton studentId={student.id} name={`${student.name} ${student.surname || ''}`.trim()} />
                                                    <ShareProfileButton compact kind="student" id={student.id} name={`${student.name} ${student.surname || ''}`.trim()} phone={student.parentPhone || student.phone} />
                                                    <button
                                                        onClick={() => handleOpenHistory(student)}
                                                        className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-all"
                                                        title="Historique des paiements"
                                                    >
                                                        <History size={20} />
                                                    </button>
                                                    <button
                                                        onClick={() => handleEdit(student)}
                                                        className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                                                    >
                                                        <Edit size={20} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                ) : (
                    <div className="p-8 phone:p-4 max-w-4xl mx-auto">
                        <div className="mb-8 flex items-center justify-between">
                            <div>
                                <h2 className="text-xl font-bold text-slate-900">
                                    {editingStudent ? 'Modifier le dossier' : 'Nouvel Élève'}
                                </h2>
                                <p className="text-sm text-slate-500">Saisissez les informations de l'étudiant</p>
                            </div>
                            <button
                                onClick={handleCloseAddView}
                                className="text-sm font-bold text-blue-600 hover:text-blue-700 underline underline-offset-4"
                            >
                                Retour à la liste
                            </button>
                        </div>
                        <AddStudentForm
                            onSuccess={handleStudentAdded}
                            initialData={editingStudent}
                        />
                    </div>
                )}
            </div>

            {/* Payment History Modal */}
            {isHistoryModalOpen && (
                <div className="sheet fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col">
                        <div className="relative p-6 phone:p-4 border-b border-slate-100 flex justify-between items-center phone:flex-wrap phone:gap-3">
                            <div>
                                <h2 className="text-lg font-bold text-slate-900">Historique des paiements</h2>
                                {historyStudent && (
                                    <p className="text-sm text-slate-500 mt-0.5">
                                        {historyStudent.name} {historyStudent.surname}
                                    </p>
                                )}
                            </div>
                            <div className="flex items-center gap-2 phone:flex-wrap">
                                <button
                                    onClick={() => setShowAddPaymentForm(v => !v)}
                                    className="flex items-center gap-2 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 rounded-lg text-sm font-semibold transition-colors"
                                >
                                    <PlusCircle size={16} />
                                    Ajouter un paiement
                                </button>
                                {sortedHistoryPayments.length > 0 && (
                                    <button
                                        onClick={handleExportHistoryPdf}
                                        className="flex items-center gap-2 px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg text-sm font-semibold transition-colors"
                                    >
                                        <FileText size={16} />
                                        Exporter en PDF
                                    </button>
                                )}
                                <button
                                    onClick={handleCloseHistory}
                                    className="text-slate-400 hover:text-slate-600 transition-colors phone:absolute phone:top-3 phone:right-3 phone:p-1"
                                    aria-label="Fermer"
                                >
                                    <X size={22} />
                                </button>
                            </div>
                        </div>

                        {showAddPaymentForm && (
                            <form
                                onSubmit={handleAddPayment}
                                className="p-6 phone:p-4 border-b border-slate-100 bg-emerald-50/50 grid grid-cols-2 sm:grid-cols-4 gap-3 items-end"
                            >
                                <div className="col-span-1">
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Date</label>
                                    <input
                                        type="date"
                                        required
                                        value={newPayment.date}
                                        onChange={(e) => setNewPayment(p => ({ ...p, date: e.target.value }))}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                                    />
                                </div>
                                <div className="col-span-1">
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Montant (MAD)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        required
                                        placeholder="0.00"
                                        value={newPayment.amount}
                                        onChange={(e) => setNewPayment(p => ({ ...p, amount: e.target.value }))}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                                    />
                                </div>
                                <div className="col-span-1">
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Mode</label>
                                    <select
                                        value={newPayment.method}
                                        onChange={(e) => setNewPayment(p => ({ ...p, method: e.target.value as 'CASH' | 'CHECK' }))}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                                    >
                                        <option value="CASH">Espèces</option>
                                        <option value="CHECK">Chèque</option>
                                    </select>
                                </div>
                                <div className="col-span-1">
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Explication</label>
                                    <input
                                        type="text"
                                        placeholder="Ex: Paiement mensuel Mars"
                                        value={newPayment.note}
                                        onChange={(e) => setNewPayment(p => ({ ...p, note: e.target.value }))}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                                    />
                                </div>
                                <div className="col-span-2 sm:col-span-4 flex justify-end">
                                    <button
                                        type="submit"
                                        disabled={isAddingPayment}
                                        className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-bold transition-colors disabled:opacity-50"
                                    >
                                        {isAddingPayment ? 'Enregistrement...' : 'Enregistrer le paiement'}
                                    </button>
                                </div>
                            </form>
                        )}

                        <div className="flex-1 overflow-auto p-6 phone:p-4">
                            {isLoadingHistory ? (
                                <div className="flex justify-center items-center gap-3 py-12 text-slate-500">
                                    <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                                    Chargement...
                                </div>
                            ) : sortedHistoryPayments.length === 0 ? (
                                <div className="text-center py-12 text-slate-400">
                                    <Wallet size={40} className="mx-auto mb-3 opacity-50" />
                                    <p className="font-medium">Aucun paiement enregistré</p>
                                </div>
                            ) : (
                                <table className="table-cards w-full text-left text-sm">
                                    <thead className="bg-slate-50 text-slate-500 font-bold text-xs uppercase tracking-wider">
                                        <tr>
                                            <th className="px-3 py-2 rounded-l-lg">Date</th>
                                            <th className="px-3 py-2">Montant</th>
                                            <th className="px-3 py-2">Mode</th>
                                            <th className="px-3 py-2">Explication</th>
                                            <th className="px-3 py-2 rounded-r-lg text-right">Reçu</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {sortedHistoryPayments.map((payment: any) => (
                                            <tr key={payment.id}>
                                                <td data-title className="px-3 py-3 whitespace-nowrap text-slate-600">
                                                    {new Date(payment.date).toLocaleDateString('fr-FR')}
                                                </td>
                                                <td data-label="Montant" className="px-3 py-3 font-bold text-slate-800 whitespace-nowrap">
                                                    {Number(payment.amount).toFixed(2)} MAD
                                                </td>
                                                <td data-label="Mode" className="px-3 py-3 text-slate-600 whitespace-nowrap">
                                                    {payment.method === 'CASH' ? 'Espèces' : payment.method === 'CHECK' ? 'Chèque' : payment.method}
                                                </td>
                                                <td data-label="Explication" className="px-3 py-3 text-slate-500">
                                                    {formatPaymentNote(payment.note)}
                                                </td>
                                                <td data-label="Reçu" className="px-3 py-3 text-right">
                                                    <button
                                                        onClick={() => printPaymentReceipt(payment, historyStudent, schoolProfile)}
                                                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                                        title="Imprimer le reçu"
                                                    >
                                                        <Printer size={16} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>

                        {sortedHistoryPayments.length > 0 && (
                            <div className="p-6 phone:p-4 border-t border-slate-100 flex justify-between items-center bg-slate-50 rounded-b-2xl">
                                <span className="font-semibold text-slate-600">Total payé</span>
                                <span className="text-xl font-black text-emerald-600">
                                    {sortedHistoryPayments.reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0).toFixed(2)} MAD
                                </span>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
