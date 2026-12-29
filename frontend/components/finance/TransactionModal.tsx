'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { transactionsApi } from '@/lib/services/transactions';
import { EXPENSE_CATEGORIES, FOR_EMPLOYEE, OTHER, sameExpenses, suggestionsFor, Transaction } from '@/lib/expenseCategories';

export interface Employee { id: string; name: string; role: string }

const FIELD = 'w-full px-4 py-2 border border-gray-200 rounded-lg bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none';
const LABEL = 'block text-sm font-semibold text-gray-700 mb-2';
const ROLES: Record<string, string> = { TEACHER: 'Professeur', SECRETARY: 'Secrétaire', ADMIN: 'Administrateur' };
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10); };

export default function TransactionModal({ transactions, employees, onClose, onSaved }: { transactions: Transaction[]; employees: Employee[]; onClose: () => void; onSaved: () => void }) {
    const [type, setType] = useState<'INCOME' | 'EXPENSE'>('EXPENSE');
    const [category, setCategory] = useState('');
    const [description, setDescription] = useState('');
    const [employee, setEmployee] = useState('');
    const [amount, setAmount] = useState('');
    const [proposed, setProposed] = useState(''); // amount filled in by us: replaced freely, never what was typed
    const [date, setDate] = useState(today);
    const [saving, setSaving] = useState(false);

    const expense = type === 'EXPENSE';
    const suggestions = useMemo(() => suggestionsFor(category, transactions), [category, transactions]);
    const kind = expense && category === 'Personnel' ? FOR_EMPLOYEE.find(f => description === f || description.startsWith(`${f} - `)) : undefined;
    const person = employees.find(e => e.id === employee)?.name;
    const earlier = expense && category && (!kind || person) ? sameExpenses(transactions, category, description, person) : [];
    const already = earlier.find(t => t.date.slice(0, 7) === date.slice(0, 7));

    const propose = (text: string, name?: string) => {
        if (amount && amount !== proposed) return;
        const last = sameExpenses(transactions, category, text, name)[0];
        const value = last ? String(last.amount) : '';
        setAmount(value); setProposed(value);
    };
    const clearProposal = () => { if (amount === proposed) setAmount(''); setProposed(''); };
    const chooseType = (t: 'INCOME' | 'EXPENSE') => {
        if (t === type) return;
        setType(t); setCategory(''); setDescription(''); setEmployee(''); clearProposal();
    };
    const chooseCategory = (c: string) => {
        if (c === category) return;
        setCategory(c); setDescription(''); setEmployee(''); clearProposal();
    };
    const chooseSuggestion = (text: string) => {
        setDescription(text); setEmployee('');
        if (category === 'Personnel' && FOR_EMPLOYEE.includes(text)) clearProposal(); else propose(text);
    };
    const chooseEmployee = (id: string) => {
        const name = employees.find(e => e.id === id)?.name;
        setEmployee(id);
        setDescription(name ? `${kind} - ${name}` : kind!);
        if (name) propose(`${kind} - ${name}`, name); else clearProposal();
    };

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (saving) return;
        if (!category) { alert('Choisissez une catégorie'); return; }
        setSaving(true);
        try {
            const result = await transactionsApi.create({ type, amount: parseFloat(amount), category: category.trim(), description: description.trim(), date });
            if (!result.success) throw new Error(result.error || result.message || 'Erreur inconnue');
            onSaved();
        } catch (error: any) {
            alert(`Erreur: ${error.message || 'Impossible de créer la transaction'}`);
            setSaving(false);
        }
    };

    const typeButton = (t: 'INCOME' | 'EXPENSE', label: string, on: string) => (
        <button type="button" aria-pressed={type === t} onClick={() => chooseType(t)} className={`py-3 rounded-xl font-bold border-2 transition-all ${type === t ? on : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}>{label}</button>
    );

    return (
        <div className="sheet fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div role="dialog" aria-label="Nouvelle Transaction" className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
                <div className="p-6 phone:p-4 border-b border-gray-100 flex justify-between items-center">
                    <h2 className="text-xl font-bold text-gray-800">Nouvelle Transaction</h2>
                    <button type="button" onClick={onClose} aria-label="Fermer" className="text-gray-400 hover:text-gray-600 transition-colors"><X size={24} /></button>
                </div>
                <form onSubmit={submit} className="p-6 phone:p-4 space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        {typeButton('INCOME', 'Revenu', 'border-green-500 bg-green-50 text-green-600')}
                        {typeButton('EXPENSE', 'Dépense', 'border-red-500 bg-red-50 text-red-600')}
                    </div>

                    {expense ? (
                        <div>
                            <span className={LABEL}>Catégorie</span>
                            <div className="grid grid-cols-2 gap-2">
                                {EXPENSE_CATEGORIES.map(({ name, icon: Icon }) => (
                                    <button key={name} type="button" aria-pressed={category === name} onClick={() => chooseCategory(name)}
                                        className={`min-h-[48px] px-3 py-2 rounded-xl border-2 flex items-center gap-2 text-left text-sm font-semibold leading-tight ${category === name ? 'border-red-500 bg-red-50 text-red-700' : 'border-gray-200 text-gray-700 hover:border-gray-300'}`}>
                                        <Icon size={18} className="shrink-0" /> {name}
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <label className={LABEL}>Catégorie
                            <input type="text" required value={category} onChange={e => setCategory(e.target.value)} className={`${FIELD} mt-2 font-normal`} />
                        </label>
                    )}

                    {(!expense || category) && (
                        <div>
                            <label htmlFor="tx-description" className={LABEL}>Description</label>
                            {expense && suggestions.length > 0 && (
                                <div className="flex flex-wrap gap-2 mb-2">
                                    {suggestions.map(s => {
                                        const on = kind ? s === kind : s === description;
                                        return <button key={s} type="button" aria-pressed={on} onClick={() => chooseSuggestion(s)} className={`min-h-[40px] px-3 rounded-full border text-sm font-medium ${on ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`}>{s}</button>;
                                    })}
                                </div>
                            )}
                            {kind && (
                                <select aria-label="Employé" value={employee} onChange={e => chooseEmployee(e.target.value)} className={`${FIELD} mb-2`}>
                                    <option value="">Choisir un employé...</option>
                                    {employees.map(e => <option key={e.id} value={e.id}>{e.name} · {ROLES[e.role] || e.role}</option>)}
                                </select>
                            )}
                            <input id="tx-description" type="text" value={description} required={expense && category === OTHER}
                                onChange={e => { setDescription(e.target.value); setEmployee(''); }}
                                placeholder={expense && category === OTHER ? 'Précisez la dépense' : 'Ou écrivez une autre description'} className={FIELD} />
                        </div>
                    )}

                    {already && (
                        <p role="status" className="flex gap-2 rounded-xl bg-amber-50 text-amber-900 text-sm px-4 py-3">
                            <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                            <span>Déjà enregistré ce mois-ci : {already.amount.toLocaleString('fr-FR')} DH le {new Date(already.date).toLocaleDateString('fr-FR')}.</span>
                        </p>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                        <label className={LABEL}>Montant (DH)
                            <input type="number" inputMode="decimal" min="0.01" step="0.01" required placeholder="0.00" value={amount} onChange={e => { setAmount(e.target.value); setProposed(''); }} className={`${FIELD} mt-2 font-normal`} />
                            {proposed && amount === proposed && <span className="block mt-1 text-xs font-normal text-gray-500">Dernier montant payé</span>}
                        </label>
                        <label className={LABEL}>Date
                            <input type="date" required value={date} onChange={e => setDate(e.target.value)} className={`${FIELD} mt-2 font-normal`} />
                        </label>
                    </div>

                    <div className="sheet-actions pt-2">
                        <button type="submit" disabled={saving} className={`w-full py-3 rounded-xl font-bold text-white shadow-lg disabled:opacity-60 ${expense ? 'bg-red-600 hover:bg-red-700 shadow-red-500/30' : 'bg-green-600 hover:bg-green-700 shadow-green-500/30'}`}>
                            {saving ? 'Enregistrement...' : 'Enregistrer'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
