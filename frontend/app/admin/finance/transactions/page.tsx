'use client';

import { useState, useEffect } from 'react';
import {
    DollarSign,
    TrendingUp,
    TrendingDown,
    Plus,
    Trash2,
    Search,
    ArrowUpRight,
    ArrowDownLeft,
    Wallet
} from 'lucide-react';
import TransactionModal, { Employee } from '@/components/finance/TransactionModal';
import { categoryOf, EXPENSE_CATEGORIES, Transaction } from '@/lib/expenseCategories';
import { triggerDashboardRefresh } from '@/lib/utils/dashboardRefresh';
import { transactionsApi } from '@/lib/services/transactions';
import api from '@/lib/api';

interface TransactionStats {
    totalIncome: number;
    totalExpense: number;
    balance: number;
}

export default function TransactionsPage() {
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [stats, setStats] = useState<TransactionStats>({ totalIncome: 0, totalExpense: 0, balance: 0 });
    const [loading, setLoading] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');

    const [filterCategory, setFilterCategory] = useState('');
    const [filterMonth, setFilterMonth] = useState('');
    const [personnel, setPersonnel] = useState<Employee[]>([]);

    useEffect(() => {
        loadTransactions();
        loadStats();
        loadPersonnel();
    }, []);

    const loadPersonnel = async () => {
        try {
            // Same API instance as the rest of the app (works in production, sends the token)
            const [teachersRes, usersRes] = await Promise.all([api.get('/teachers'), api.get('/users')]);
            const teachersData = teachersRes.data;
            const usersData = usersRes.data;

            const allPersonnel: Employee[] = [];

            if (teachersData.success && teachersData.data) {
                teachersData.data.forEach((t: any) => {
                    allPersonnel.push({
                        id: t.id,
                        name: `${t.name} ${t.surname || ''}`.trim(),
                        role: 'TEACHER'
                    });
                });
            }

            if (usersData.success && usersData.data) {
                usersData.data.forEach((u: any) => {
                    allPersonnel.push({
                        id: u.id,
                        name: u.name,
                        role: u.role
                    });
                });
            }

            setPersonnel(allPersonnel);
        } catch (error) {
            console.error('Failed to load personnel:', error);
        }
    };

    const loadTransactions = async () => {
        try {
            setLoading(true);
            const result = await transactionsApi.getAll();
            if (result.success) {
                setTransactions(result.data || []);
            } else {
                console.error('Failed to load transactions:', result);
            }
        } catch (error) {
            console.error('Failed to load transactions:', error);
        } finally {
            setLoading(false);
        }
    };

    const loadStats = async () => {
        try {
            const result = await transactionsApi.getStats();
            if (result.success) {
                setStats(result.data);
            } else {
                console.error('Failed to load stats:', result);
            }
        } catch (error) {
            console.error('Failed to load stats:', error);
        }
    };


    const handleSaved = async () => {
        setShowModal(false);
        await Promise.all([loadTransactions(), loadStats()]);
        triggerDashboardRefresh();
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Êtes-vous sûr de vouloir supprimer cette transaction ?')) return;

        try {
            const result = await transactionsApi.delete(id);

            if (result.success) {
                // Reload transactions and stats
                await loadTransactions();
                await loadStats();

                // Trigger dashboard refresh
                triggerDashboardRefresh();
            } else {
                alert(`Erreur: ${result.error || result.message || 'Erreur lors de la suppression'}`);
            }
        } catch (error: any) {
            console.error('Error deleting transaction:', error);
            alert(`Erreur: ${error.message || 'Impossible de supprimer la transaction'}`);
        }
    };

    const filteredTransactions = transactions.filter(t => {
        const matchesSearch = t.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            t.category.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesType = filterType === 'ALL' || t.type === filterType;
        const matchesCategory = !filterCategory || (t.type === 'EXPENSE' && categoryOf(t) === filterCategory);
        return matchesSearch && matchesType && matchesCategory && (!filterMonth || t.date.startsWith(filterMonth));
    });
    const months = Array.from(new Set(transactions.map(t => t.date.slice(0, 7)))).sort().reverse();
    const monthLabel = (m: string) => new Date(`${m}-15`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    const filteredExpense = filteredTransactions.reduce((sum, t) => sum + (t.type === 'EXPENSE' ? t.amount : 0), 0);

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD' }).format(amount);
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between phone:flex-wrap phone:gap-3">
                <div>
                    <h1 className="text-3xl phone:text-2xl font-bold text-gray-800">Transactions</h1>
                    <p className="text-gray-600 mt-1">Gérer les revenus et les dépenses</p>
                </div>
                <button
                    onClick={() => setShowModal(true)}
                    className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 phone:px-4 py-3 rounded-xl font-bold shadow-lg shadow-blue-500/30 transition-all transform hover:scale-105"
                >
                    <Plus size={20} />
                    Nouvelle Transaction
                </button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 phone:gap-4">
                <div className="bg-white p-6 phone:p-4 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                        <div className="bg-green-100 p-3 rounded-xl">
                            <TrendingUp className="text-green-600" size={24} />
                        </div>
                        <span className="text-sm font-medium text-green-600 bg-green-50 px-3 py-1 rounded-full">
                            Revenus
                        </span>
                    </div>
                    <h3 className="text-3xl phone:text-2xl md:text-xl xl:text-3xl font-bold text-gray-800">{formatCurrency(stats.totalIncome)}</h3>
                    <p className="text-gray-500 text-sm mt-1">Total des entrées</p>
                </div>

                <div className="bg-white p-6 phone:p-4 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                        <div className="bg-red-100 p-3 rounded-xl">
                            <TrendingDown className="text-red-600" size={24} />
                        </div>
                        <span className="text-sm font-medium text-red-600 bg-red-50 px-3 py-1 rounded-full">
                            Dépenses
                        </span>
                    </div>
                    <h3 className="text-3xl phone:text-2xl md:text-xl xl:text-3xl font-bold text-gray-800">{formatCurrency(stats.totalExpense)}</h3>
                    <p className="text-gray-500 text-sm mt-1">Total des sorties</p>
                </div>

                <div className="bg-gradient-to-br from-blue-600 to-purple-600 p-6 phone:p-4 rounded-2xl shadow-lg text-white">
                    <div className="flex items-center justify-between mb-4">
                        <div className="bg-white/20 p-3 rounded-xl backdrop-blur-sm">
                            <Wallet className="text-white" size={24} />
                        </div>
                        <span className="text-sm font-medium bg-white/20 px-3 py-1 rounded-full backdrop-blur-sm">
                            Solde
                        </span>
                    </div>
                    <h3 className="text-3xl phone:text-2xl md:text-xl xl:text-3xl font-bold">{formatCurrency(stats.balance)}</h3>
                    <p className="text-blue-100 text-sm mt-1">Balance actuelle</p>
                </div>
            </div>

            {/* Filters */}
            <div className="flex flex-col xl:flex-row gap-4 bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                    <input
                        type="text"
                        placeholder="Rechercher une transaction..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none transition-all"
                    />
                </div>
                <div className="flex gap-2">
                    {(['ALL', 'INCOME', 'EXPENSE'] as const).map((type) => (
                        <button
                            key={type}
                            onClick={() => { setFilterType(type); if (type === 'INCOME') setFilterCategory(''); }}
                            className={`px-4 py-2 rounded-lg font-medium transition-colors ${filterType === type
                                ? 'bg-blue-600 text-white'
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                        >
                            {type === 'ALL' ? 'Tout' : type === 'INCOME' ? 'Revenus' : 'Dépenses'}
                        </button>
                    ))}
                </div>
                <div className="flex gap-2">
                    <select aria-label="Catégorie de dépense" value={filterCategory} onChange={e => { setFilterCategory(e.target.value); if (e.target.value && filterType === 'INCOME') setFilterType('ALL'); }} className="min-w-0 flex-1 px-3 py-2 rounded-lg border border-gray-200 bg-white text-gray-700 outline-none focus:border-blue-500">
                        <option value="">Toutes les catégories</option>
                        {EXPENSE_CATEGORIES.map(c => <option key={c.name}>{c.name}</option>)}
                    </select>
                    <select aria-label="Mois" value={filterMonth} onChange={e => setFilterMonth(e.target.value)} className="min-w-0 flex-1 px-3 py-2 rounded-lg border border-gray-200 bg-white text-gray-700 outline-none focus:border-blue-500">
                        <option value="">Tous les mois</option>
                        {months.map(m => <option key={m} value={m}>{monthLabel(m)}</option>)}
                    </select>
                </div>
            </div>

            {(filterCategory || filterMonth) && (
                <p className="flex justify-between gap-3 rounded-xl bg-red-50 px-5 py-3 font-semibold text-red-700">
                    <span>Dépenses{filterCategory && ` : ${filterCategory}`}{filterMonth && ` · ${monthLabel(filterMonth)}`}</span>
                    <span className="whitespace-nowrap">{formatCurrency(filteredExpense)}</span>
                </p>
            )}

            {/* Transactions List */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="table-cards w-full">
                        <thead className="bg-gray-50 border-b border-gray-100">
                            <tr>
                                <th className="text-left py-4 px-6 phone:px-4 text-sm font-semibold text-gray-600">Type</th>
                                <th className="text-left py-4 px-6 phone:px-4 text-sm font-semibold text-gray-600">Description</th>
                                <th className="text-left py-4 px-6 phone:px-4 text-sm font-semibold text-gray-600">Catégorie</th>
                                <th className="text-left py-4 px-6 phone:px-4 text-sm font-semibold text-gray-600">Date</th>
                                <th className="text-right py-4 px-6 phone:px-4 text-sm font-semibold text-gray-600">Montant</th>
                                <th className="text-right py-4 px-6 phone:px-4 text-sm font-semibold text-gray-600">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {filteredTransactions.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-8 text-center text-gray-500">
                                        Aucune transaction trouvée
                                    </td>
                                </tr>
                            ) : (
                                filteredTransactions.map((transaction) => (
                                    <tr key={transaction.id} className="hover:bg-gray-50 transition-colors">
                                        <td data-label="Type" className="py-4 px-6 phone:px-4">
                                            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold ${transaction.type === 'INCOME'
                                                ? 'bg-green-100 text-green-700'
                                                : 'bg-red-100 text-red-700'
                                                }`}>
                                                {transaction.type === 'INCOME' ? (
                                                    <ArrowDownLeft size={14} />
                                                ) : (
                                                    <ArrowUpRight size={14} />
                                                )}
                                                {transaction.type === 'INCOME' ? 'Revenu' : 'Dépense'}
                                            </div>
                                        </td>
                                        <td data-title className="py-4 px-6 phone:px-4 font-medium text-gray-800">
                                            {transaction.description || '-'}
                                        </td>
                                        <td data-label="Catégorie" className="py-4 px-6 phone:px-4 text-gray-600">
                                            {transaction.category}
                                        </td>
                                        <td data-label="Date" className="py-4 px-6 phone:px-4 text-gray-600">
                                            {new Date(transaction.date).toLocaleDateString('fr-FR')}
                                        </td>
                                        <td data-label="Montant" className={`py-4 px-6 phone:px-4 text-right font-bold ${transaction.type === 'INCOME' ? 'text-green-600' : 'text-red-600'
                                            }`}>
                                            {transaction.type === 'INCOME' ? '+' : '-'}{formatCurrency(transaction.amount)}
                                        </td>
                                        <td data-label="Actions" className="py-4 px-6 phone:px-4 text-right">
                                            <button
                                                onClick={() => handleDelete(transaction.id)}
                                                className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {showModal && <TransactionModal transactions={transactions} employees={personnel} onClose={() => setShowModal(false)} onSaved={handleSaved} />}
        </div>
    );
}
