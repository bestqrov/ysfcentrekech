'use client';

import { useState, useEffect } from 'react';
import {
    Users,
    DollarSign,
    TrendingUp,
    Calendar,
    Plus,
    Edit,
    Trash2,
    Check,
    X,
    FileText,
    Percent
} from 'lucide-react';
import { getTeachers, createTeacher, updateTeacher } from '@/lib/services/teachers';
import { getSecretaries } from '@/lib/services/users';
import api from '@/lib/api';
import {
    createSalaryPayment,
    getSalaryCalculation,
    type SalaryLine,
    getSalaryPayments,
    generateMonthlySalaries as generateMonthlySalariesApi,
    paySalaryPayment as paySalaryPaymentApi,
    deleteSalaryPayment as deleteSalaryPaymentApi,
} from '@/lib/services/payments';

type SalaryType = 'PERCENTAGE' | 'HOURLY' | 'FIXED';

interface Personnel {
    id: string;
    name: string;
    type: 'TEACHER' | 'SECRETARY';
    salaryType: SalaryType;
    salaryAmount?: number;
    salaryPercentage?: number;
}

interface SalaryPayment {
    id: string;
    personnelId: string;
    personnelName: string;
    personnelType: 'TEACHER' | 'SECRETARY';
    salaryType: string;
    month: string;
    calculatedAmount: number;
    paidAmount: number;
    paymentDate?: string;
    status: 'PENDING' | 'PAID' | 'PARTIAL';
    notes?: string;
}

const getSalaryTypeLabel = (type: string) => {
    switch (type) {
        case 'PERCENTAGE': return 'Salaire avec %';
        case 'HOURLY': return 'Par heure';
        case 'FIXED': return 'Mensuel fixe';
        case 'FIXED_MONTHLY': return 'Mensuel Fixe'; // salaries generated before
        case 'FORFAIT': return 'Forfait';
        default: return type;
    }
};


// Amount of the selected month and how it was obtained
const SalaryDetail = ({ line }: { line?: SalaryLine }) => !line ? null : (
    <p className={`text-xs mt-1 ${line.amount === null ? 'text-orange-600 font-semibold' : 'text-gray-500'}`}>
        {line.amount === null ? line.detail : <><b className="text-gray-700">{line.amount.toFixed(2)} MAD</b> = {line.detail}</>}
    </p>
);

export default function PaiementsPage() {
    const [personnel, setPersonnel] = useState<Personnel[]>([]);
    const [payments, setPayments] = useState<SalaryPayment[]>([]);
    const [calculation, setCalculation] = useState<SalaryLine[]>([]); // this month's amount per person, from the server
    const [showPersonnelModal, setShowPersonnelModal] = useState(false);
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [editingPersonnel, setEditingPersonnel] = useState<Personnel | null>(null);
    const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));

    // Form state
    const [formData, setFormData] = useState({
        name: '',
        type: 'TEACHER' as 'TEACHER' | 'SECRETARY',
        salaryType: 'FIXED' as SalaryType,
        salaryAmount: '',
        salaryPercentage: ''
    });

    useEffect(() => {
        loadData();
    }, []);

    const loadCalculation = (month: string) =>
        getSalaryCalculation(month).then(setCalculation).catch(() => setCalculation([]));

    useEffect(() => { loadCalculation(selectedMonth); }, [selectedMonth]);

    const loadData = async () => {
        try {
            // Load personnel from API
            const teachersData = await getTeachers();
            const paddedTeachers = teachersData.map(t => ({
                id: t.id,
                name: t.name,
                type: 'TEACHER' as const,
                salaryType: (['PERCENTAGE', 'FIXED'].includes(t.paymentType as string) ? t.paymentType : 'HOURLY') as SalaryType,
                salaryAmount: t.hourlyRate, // per hour, or per month for a fixed salary
                salaryPercentage: t.commission,
            }));

            const secretariesData = await getSecretaries();
            const paddedSecretaries = secretariesData.map(s => ({
                id: s.id,
                name: s.name,
                type: 'SECRETARY' as const,
                salaryType: 'FIXED' as const,
                salaryAmount: (s as any).salary ?? undefined,
                salaryPercentage: 0,
            }));

            // Combine
            setPersonnel([...paddedTeachers, ...paddedSecretaries] as Personnel[]);

        } catch (error) {
            console.error('Failed to load personnel:', error);
            alert('Erreur lors du chargement du personnel. Vérifiez votre connexion.');
        }

        try {
            const salaryData = await getSalaryPayments();
            setPayments(salaryData.map((p: any) => ({
                id: p.id,
                personnelId: p.personnelId,
                personnelName: p.personnelName,
                personnelType: p.personnelType,
                salaryType: p.salaryType,
                month: p.month,
                calculatedAmount: p.calculatedAmount,
                paidAmount: p.paidAmount,
                paymentDate: p.paymentDate,
                status: p.status,
                notes: p.notes,
            })));
        } catch (error) {
            console.error('Failed to load salary payments:', error);
            alert('Erreur lors du chargement des salaires.');
        }
    };

    const savePayments = (data: SalaryPayment[]) => {
        setPayments(data);
    };

    const handleSubmitPersonnel = async (e: React.FormEvent) => {
        e.preventDefault();

        try {
            if (formData.type === 'TEACHER') {
                if (editingPersonnel) {
                    await updateTeacher(editingPersonnel.id, {
                        name: formData.name,
                        paymentType: formData.salaryType,
                        hourlyRate: formData.salaryAmount ? parseFloat(formData.salaryAmount) : 0,
                        commission: formData.salaryPercentage ? parseFloat(formData.salaryPercentage) : 0,
                    });
                } else {
                    await createTeacher({
                        name: formData.name,
                        paymentType: formData.salaryType,
                        hourlyRate: formData.salaryAmount ? parseFloat(formData.salaryAmount) : 0,
                        commission: formData.salaryPercentage ? parseFloat(formData.salaryPercentage) : 0,
                    });
                }
                loadData(); // Reload to get fresh data
                loadCalculation(selectedMonth);
            } else if (editingPersonnel) {
                await api.put(`/users/secretaries/${editingPersonnel.id}`, { name: formData.name, salary: parseFloat(formData.salaryAmount) || 0 });
                loadData();
                loadCalculation(selectedMonth);
            } else {
                alert("La création de secrétaires doit se faire via la page Utilisateurs.");
            }
            resetForm();
        } catch (error) {
            console.error('Error saving personnel:', error);
            alert('Erreur lors de la sauvegarde');
        }
    };

    const resetForm = () => {
        setFormData({
            name: '',
            type: 'TEACHER',
            salaryType: 'FIXED',
            salaryAmount: '',
            salaryPercentage: ''
        });
        setEditingPersonnel(null);
        setShowPersonnelModal(false);
    };

    const handleEdit = (person: Personnel) => {
        setEditingPersonnel(person);
        setFormData({
            name: person.name,
            type: person.type,
            salaryType: person.salaryType,
            salaryAmount: person.salaryAmount?.toString() || '',
            salaryPercentage: person.salaryPercentage?.toString() || ''
        });
        setShowPersonnelModal(true);
    };

    const generateMonthlySalaries = async () => {
        try {
            const { created, updated, skipped } = await generateMonthlySalariesApi(selectedMonth);
            await loadData();
            const lines = [
                created || updated ? `${created} salaire(s) généré(s), ${updated} mis à jour.` : 'Aucun salaire à générer pour ce mois.',
                ...(skipped.length ? ['', 'Non calculés :', ...skipped.map(x => `- ${x.name} : ${x.reason}`)] : []),
            ];
            alert(lines.join('\n'));
        } catch (error) {
            console.error('Error generating salaries:', error);
            alert('Erreur lors de la génération des salaires.');
        }
    };

    const markAsPaid = async (paymentId: string) => {
        try {
            const updated = await paySalaryPaymentApi(paymentId);
            savePayments(payments.map(p =>
                p.id === paymentId
                    ? { ...p, status: updated.status, paidAmount: updated.paidAmount, paymentDate: updated.paymentDate }
                    : p
            ));
        } catch (error) {
            console.error('Error marking salary as paid:', error);
            alert('Erreur lors du paiement du salaire.');
        }
    };

    const [editingPayment, setEditingPayment] = useState<SalaryPayment | null>(null);

    const handleEditPayment = (payment: SalaryPayment) => {
        setEditingPayment(payment);
        setShowPaymentModal(true);
    };

    const handleDeletePayment = async (id: string) => {
        if (confirm('Supprimer ce salaire ? S\'il est payé, sa dépense est aussi retirée des Transactions.')) {
            try {
                await deleteSalaryPaymentApi(id);
                savePayments(payments.filter(p => p.id !== id));
            } catch (error) {
                console.error('Error deleting salary payment:', error);
                alert('Erreur lors de la suppression du paiement.');
            }
        }
    };

    const lineOf = (id: string) => calculation.find(l => l.personnelId === id);
    const teachers = personnel.filter(p => p.type === 'TEACHER');
    const secretaries = personnel.filter(p => p.type === 'SECRETARY');
    const monthlyPayments = payments.filter(p => p.month === selectedMonth);



    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between phone:flex-wrap phone:gap-3">
                <div>
                    <h1 className="text-3xl phone:text-2xl font-bold text-gray-800">Gestion des Salaires</h1>
                    <p className="text-gray-600 mt-1">Gérer les salaires du personnel</p>
                </div>
                <div className="flex gap-3 phone:w-full phone:flex-col">
                    <button
                        onClick={() => setShowPaymentModal(true)}
                        className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-6 phone:px-4 py-3 phone:justify-center rounded-xl font-bold shadow-lg transition-all"
                    >
                        <DollarSign size={20} />
                        Effectuer un salaire
                    </button>
                    <button
                        onClick={() => setShowPersonnelModal(true)}
                        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 phone:px-4 py-3 phone:justify-center rounded-xl font-bold shadow-lg transition-all"
                    >
                        <Plus size={20} />
                        Ajouter Personnel
                    </button>
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 phone:gap-4">
                <div className="bg-white p-6 phone:p-4 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                        <div className="bg-blue-100 p-3 rounded-xl">
                            <Users className="text-blue-600" size={24} />
                        </div>
                    </div>
                    <h3 className="text-3xl phone:text-2xl font-bold text-gray-800">{teachers.length}</h3>
                    <p className="text-gray-500 text-sm mt-1">Professeurs</p>
                </div>

                <div className="bg-white p-6 phone:p-4 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                        <div className="bg-purple-100 p-3 rounded-xl">
                            <Users className="text-purple-600" size={24} />
                        </div>
                    </div>
                    <h3 className="text-3xl phone:text-2xl font-bold text-gray-800">{secretaries.length}</h3>
                    <p className="text-gray-500 text-sm mt-1">Secrétaires</p>
                </div>

                <div className="bg-gradient-to-br from-green-600 to-emerald-600 p-6 phone:p-4 rounded-2xl shadow-lg text-white">
                    <div className="flex items-center justify-between mb-4">
                        <div className="bg-white/20 p-3 rounded-xl backdrop-blur-sm">
                            <DollarSign className="text-white" size={24} />
                        </div>
                    </div>
                    <h3 className="text-3xl phone:text-2xl font-bold">
                        {monthlyPayments.reduce((sum, p) => sum + p.calculatedAmount, 0).toFixed(2)} MAD
                    </h3>
                    <p className="text-green-100 text-sm mt-1">Total ce mois</p>
                </div>
            </div>

            {/* Monthly Salary Calculation */}
            <div className="bg-white p-6 phone:p-4 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex items-center justify-between mb-4 phone:flex-wrap phone:gap-3">
                    <h2 className="text-xl font-bold text-gray-800">Calcul Mensuel</h2>
                    <div className="flex items-center gap-4 phone:w-full phone:flex-wrap phone:gap-2">
                        <input
                            type="month"
                            value={selectedMonth}
                            onChange={(e) => setSelectedMonth(e.target.value)}
                            className="px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                        />
                        <button
                            onClick={generateMonthlySalaries}
                            className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium transition-all"
                        >
                            <Calendar size={18} />
                            Générer Salaires
                        </button>
                    </div>
                </div>

                {monthlyPayments.length > 0 ? (
                    <div className="overflow-x-auto">
                        <table className="table-cards w-full">
                            <thead className="bg-gray-50 border-b border-gray-100">
                                <tr>
                                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-600">Nom</th>
                                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-600">Type</th>
                                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-600">Salaire</th>
                                    <th className="text-right py-3 px-4 text-sm font-semibold text-gray-600">Montant</th>
                                    <th className="text-center py-3 px-4 text-sm font-semibold text-gray-600">Statut</th>
                                    <th className="text-right py-3 px-4 text-sm font-semibold text-gray-600">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {monthlyPayments.map(payment => (
                                    <tr key={payment.id} className="hover:bg-gray-50">
                                        <td data-title className="py-3 px-4 font-medium text-gray-800">{payment.personnelName}</td>
                                        <td data-label="Type" className="py-3 px-4 text-gray-600">
                                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${payment.personnelType === 'TEACHER'
                                                ? 'bg-blue-100 text-blue-700'
                                                : 'bg-purple-100 text-purple-700'
                                                }`}>
                                                {payment.personnelType === 'TEACHER' ? 'Professeur' : 'Secrétaire'}
                                            </span>
                                        </td>
                                        <td data-label="Salaire" className="py-3 px-4 text-gray-600 text-sm">
                                            {getSalaryTypeLabel(payment.salaryType)}
                                            {payment.notes && <span className="block text-xs text-gray-400">{payment.notes}</span>}
                                        </td>
                                        <td data-label="Montant" className="py-3 px-4 text-right font-bold text-gray-800">
                                            {payment.calculatedAmount.toFixed(2)} MAD
                                        </td>
                                        <td data-label="Statut" className="py-3 px-4 text-center">
                                            <span className={`px-3 py-1 rounded-full text-xs font-bold ${payment.status === 'PAID'
                                                ? 'bg-green-100 text-green-700'
                                                : payment.status === 'PARTIAL'
                                                    ? 'bg-yellow-100 text-yellow-700'
                                                    : 'bg-gray-100 text-gray-700'
                                                }`}>
                                                {payment.status === 'PAID' ? 'Payé' : payment.status === 'PARTIAL' ? 'Partiel' : 'En attente'}
                                            </span>
                                        </td>
                                        <td data-label="Actions" className="py-3 px-4 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                {payment.status !== 'PAID' && (
                                                    <button
                                                        onClick={() => markAsPaid(payment.id)}
                                                        className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                                                        title="Marquer comme payé"
                                                    >
                                                        <Check size={18} />
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => handleEditPayment(payment)}
                                                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                                    title="Modifier"
                                                >
                                                    <Edit size={18} />
                                                </button>
                                                <button
                                                    onClick={() => handleDeletePayment(payment.id)}
                                                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                    title="Supprimer"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="text-center py-8 text-gray-500">
                        Aucun salaire calculé pour ce mois. Cliquez sur "Générer Salaires" pour commencer.
                    </div>
                )}
            </div>

            {/* Personnel Lists */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 phone:gap-4">
                {/* Teachers */}
                <div className="bg-white p-6 phone:p-4 rounded-2xl shadow-sm border border-gray-100">
                    <h2 className="text-xl font-bold text-gray-800 mb-4">Professeurs</h2>
                    <div className="space-y-3">
                        {teachers.length === 0 ? (
                            <p className="text-gray-500 text-center py-4">Aucun professeur</p>
                        ) : (
                            teachers.map(teacher => (
                                <div key={teacher.id} className="p-4 border border-gray-100 rounded-xl hover:border-blue-200 transition-colors">
                                    <div className="flex items-start justify-between">
                                        <div className="flex-1">
                                            <h3 className="font-bold text-gray-800">{teacher.name}</h3>
                                            <p className="text-sm text-gray-600 mt-1">
                                                {getSalaryTypeLabel(teacher.salaryType)}
                                                {teacher.salaryType === 'PERCENTAGE' ? ` (${teacher.salaryPercentage || 0}%)`
                                                    : teacher.salaryType === 'HOURLY' ? ` (${teacher.salaryAmount || 0} MAD/h)`
                                                        : ` (${teacher.salaryAmount || 0} MAD/mois)`}
                                            </p>
                                            <SalaryDetail line={lineOf(teacher.id)} />
                                        </div>
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => handleEdit(teacher)}
                                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                            >
                                                <Edit size={16} />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Secretaries */}
                <div className="bg-white p-6 phone:p-4 rounded-2xl shadow-sm border border-gray-100">
                    <h2 className="text-xl font-bold text-gray-800 mb-4">Secrétaires</h2>
                    <div className="space-y-3">
                        {secretaries.length === 0 ? (
                            <p className="text-gray-500 text-center py-4">Aucun secrétaire</p>
                        ) : (
                            secretaries.map(secretary => (
                                <div key={secretary.id} className="p-4 border border-gray-100 rounded-xl hover:border-purple-200 transition-colors">
                                    <div className="flex items-start justify-between">
                                        <div className="flex-1">
                                            <h3 className="font-bold text-gray-800">{secretary.name}</h3>
                                            <p className="text-sm text-gray-600 mt-1">
                                                {secretary.salaryAmount ? `Mensuel fixe (${secretary.salaryAmount} MAD/mois)` : 'Salaire non défini'}
                                            </p>
                                        </div>
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => handleEdit(secretary)}
                                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                            >
                                                <Edit size={16} />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* Add/Edit Personnel Modal */}
            {showPersonnelModal && (
                <div className="sheet fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl phone:max-h-[90vh] phone:overflow-y-auto">
                        <div className="p-6 phone:p-4 border-b border-gray-100 flex justify-between items-center">
                            <h2 className="text-xl font-bold text-gray-800">
                                {editingPersonnel ? 'Modifier Personnel' : 'Ajouter Personnel'}
                            </h2>
                            <button
                                type="button"
                                onClick={resetForm}
                                className="text-gray-400 hover:text-gray-600 transition-colors"
                            >
                                <X size={24} />
                            </button>
                        </div>
                        <form onSubmit={handleSubmitPersonnel} className="p-6 phone:p-4 space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Nom</label>
                                <input
                                    type="text"
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    required
                                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Type</label>
                                <div className="grid grid-cols-2 gap-4">
                                    <button
                                        type="button"
                                        onClick={() => setFormData({ ...formData, type: 'TEACHER', salaryType: 'FIXED' })}
                                        className={`py-3 rounded-xl font-bold border-2 transition-all ${formData.type === 'TEACHER'
                                            ? 'border-blue-500 bg-blue-50 text-blue-600'
                                            : 'border-gray-200 text-gray-500 hover:border-gray-300'
                                            }`}
                                    >
                                        Professeur
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFormData({ ...formData, type: 'SECRETARY', salaryType: 'FIXED' })}
                                        className={`py-3 rounded-xl font-bold border-2 transition-all ${formData.type === 'SECRETARY'
                                            ? 'border-purple-500 bg-purple-50 text-purple-600'
                                            : 'border-gray-200 text-gray-500 hover:border-gray-300'
                                            }`}
                                    >
                                        Secrétaire
                                    </button>
                                </div>
                            </div>

                            {formData.type === 'TEACHER' && (
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Type de Salaire</label>
                                    <div className="grid grid-cols-3 gap-3">
                                        <button
                                            type="button"
                                            onClick={() => setFormData({ ...formData, salaryType: 'PERCENTAGE' })}
                                            className={`py-2 px-3 rounded-lg font-medium border-2 transition-all text-sm ${formData.salaryType === 'PERCENTAGE'
                                                ? 'border-green-500 bg-green-50 text-green-600'
                                                : 'border-gray-200 text-gray-500 hover:border-gray-300'
                                                }`}
                                        >
                                            Avec %
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setFormData({ ...formData, salaryType: 'FIXED' })}
                                            className={`py-2 px-3 rounded-lg font-medium border-2 transition-all text-sm ${formData.salaryType === 'FIXED'
                                                ? 'border-blue-500 bg-blue-50 text-blue-600'
                                                : 'border-gray-200 text-gray-500 hover:border-gray-300'
                                                }`}
                                        >
                                            Mensuel Fixe
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setFormData({ ...formData, salaryType: 'HOURLY' })}
                                            className={`py-2 px-3 rounded-lg font-medium border-2 transition-all text-sm ${formData.salaryType === 'HOURLY'
                                                ? 'border-orange-500 bg-orange-50 text-orange-600'
                                                : 'border-gray-200 text-gray-500 hover:border-gray-300'
                                                }`}
                                        >
                                            Par heure
                                        </button>
                                    </div>
                                </div>
                            )}

                            {formData.salaryType === 'PERCENTAGE' ? (
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Pourcentage (%)</label>
                                    <input
                                        type="number"
                                        step="0.1"
                                        value={formData.salaryPercentage}
                                        onChange={(e) => setFormData({ ...formData, salaryPercentage: e.target.value })}
                                        required
                                        placeholder="Ex: 30"
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                    />
                                </div>
                            ) : (
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">{formData.salaryType === 'HOURLY' ? 'Tarif par heure (MAD)' : 'Montant par mois (MAD)'}</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={formData.salaryAmount}
                                        onChange={(e) => setFormData({ ...formData, salaryAmount: e.target.value })}
                                        required
                                        placeholder="Ex: 5000"
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                    />
                                </div>
                            )}

                            <div className="sheet-actions pt-4">
                                <button
                                    type="submit"
                                    className="w-full py-3 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-lg transition-all"
                                >
                                    {editingPersonnel ? 'Mettre à jour' : 'Ajouter'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Manual Payment Modal */}
            {showPaymentModal && (
                <div className="sheet fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md phone:max-h-[90vh] phone:overflow-y-auto">
                        <div className="p-6 phone:p-4 border-b border-gray-100 flex justify-between items-center">
                            <h2 className="text-xl font-bold text-gray-800">
                                {editingPayment ? 'Modifier Paiement' : 'Effectuer un Paiement'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => {
                                    setShowPaymentModal(false);
                                    setEditingPayment(null);
                                }}
                                className="text-gray-400 hover:text-gray-600 transition-colors"
                            >
                                <X size={24} />
                            </button>
                        </div>
                        <form onSubmit={async (e) => {
                            e.preventDefault();
                            const form = e.target as HTMLFormElement;
                            const personnelId = (form.elements.namedItem('personnel') as HTMLSelectElement).value;
                            const amount = parseFloat((form.elements.namedItem('amount') as HTMLInputElement).value);
                            const date = (form.elements.namedItem('date') as HTMLInputElement).value;

                            const person = personnel.find(p => p.id === personnelId);
                            if (person) {
                                try {
                                    // Call Backend API - creates the expense transaction and upserts the SalaryPayment record
                                    const result = await createSalaryPayment({
                                        personnelId: person.id,
                                        personnelType: person.type,
                                        salaryType: person.salaryType,
                                        amount: amount,
                                        // the month being paid, not the day of the payment
                                        month: editingPayment?.month || selectedMonth,
                                        date: new Date(date),
                                    });

                                    const savedPayment = result.salaryPayment;
                                    const monthOfPayment = savedPayment.month;
                                    const otherPayments = payments.filter(p =>
                                        !(p.personnelId === savedPayment.personnelId && p.month === monthOfPayment)
                                    );
                                    savePayments([...otherPayments, {
                                        id: savedPayment.id,
                                        personnelId: savedPayment.personnelId,
                                        personnelName: savedPayment.personnelName,
                                        personnelType: savedPayment.personnelType,
                                        salaryType: savedPayment.salaryType,
                                        month: savedPayment.month,
                                        calculatedAmount: savedPayment.calculatedAmount,
                                        paidAmount: savedPayment.paidAmount,
                                        paymentDate: savedPayment.paymentDate,
                                        status: savedPayment.status,
                                    }]);
                                    setShowPaymentModal(false);
                                    setEditingPayment(null);
                                    alert('Paiement enregistré avec succès et ajouté aux dépenses.');
                                } catch (error) {
                                    console.error('Error paying salary:', error);
                                    alert('Erreur lors du paiement du salaire');
                                }
                            }
                        }} className="p-6 phone:p-4 space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Personnel</label>
                                <select
                                    name="personnel"
                                    required
                                    defaultValue={editingPayment?.personnelId || ''}
                                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                >
                                    <option value="">Sélectionner un personnel</option>
                                    {personnel.map(p => (
                                        <option key={p.id} value={p.id}>{p.name} ({p.type === 'TEACHER' ? 'Prof' : 'Secrétaire'})</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Montant (MAD)</label>
                                <input
                                    type="number"
                                    name="amount"
                                    step="0.01"
                                    required
                                    defaultValue={editingPayment?.calculatedAmount || ''}
                                    placeholder="0.00"
                                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Date</label>
                                <input
                                    type="date"
                                    name="date"
                                    required
                                    defaultValue={editingPayment?.paymentDate ? editingPayment.paymentDate.split('T')[0] : new Date().toISOString().split('T')[0]}
                                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                />
                            </div>

                            <div className="sheet-actions pt-4">
                                <button
                                    type="submit"
                                    className="w-full py-3 rounded-xl font-bold text-white bg-green-600 hover:bg-green-700 shadow-lg transition-all"
                                >
                                    {editingPayment ? 'Mettre à jour' : 'Confirmer le Paiement'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
