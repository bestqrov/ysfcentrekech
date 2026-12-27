'use client';
import { PRICING_LEVEL_GROUPS, pricingLevelOrder } from '@/lib/levels';

import { useEffect, useState } from 'react';
import {
    DollarSign,
    BookOpen,
    GraduationCap,
    Edit2,
    Trash2,
    Plus,
    Check,
    X,
    CheckCircle,
    AlertCircle,
    Loader2
} from 'lucide-react';
import api from '@/lib/api';
import PaymentModePicker from '@/components/formation/PaymentModePicker';
import { dh, firstInstallment, paymentMonths } from '@/lib/installments';

interface PriceItem {
    id: string;
    category: 'SOUTIEN' | 'FORMATION' | 'COMMUNICATION';
    level: string;
    subject: string;
    price: number;
    description?: string;
    installments?: number | null; // formations: 1 = paid at once, n = over n months
}

// Used only to seed the database the first time this page loads and finds no pricing rows yet.
const DEFAULT_ITEMS: Omit<PriceItem, 'id'>[] = [
    { category: 'SOUTIEN', level: 'LYCÉE', subject: 'MATHS', price: 0, description: '2 S – 1H30 MIN x2' },
    { category: 'SOUTIEN', level: 'LYCÉE', subject: 'PHYSIQUE + CHIM', price: 0, description: '1 S — 2H00 MIN x2' },
    { category: 'SOUTIEN', level: 'LYCÉE', subject: 'S.V.T', price: 0, description: '1 S — 2H00 MIN x2' },
    { category: 'SOUTIEN', level: 'LYCÉE', subject: 'ANGLAIS', price: 0, description: '1 S — 1H30 MIN x2' },
    { category: 'SOUTIEN', level: 'LYCÉE', subject: 'FRANÇAIS', price: 0, description: '2 S --- 1H30 MIN x2' },
    { category: 'SOUTIEN', level: '1ère BAC', subject: 'S.MATHS – MATHS', price: 0, description: '2 S – 1H30 MIN x2' },
    { category: 'SOUTIEN', level: 'COLLÈGE', subject: 'MATHS', price: 0, description: '2 S – 1H30 MIN x2' },
    { category: 'SOUTIEN', level: 'COLLÈGE', subject: 'PHYSIQUE + CHIM', price: 0, description: '1 S — 2H00 MIN' },
    { category: 'SOUTIEN', level: 'COLLÈGE', subject: 'S.V.T', price: 0, description: '1 S — 2H00 MIN' },
    { category: 'SOUTIEN', level: 'COLLÈGE', subject: 'ANGLAIS', price: 0, description: '1 S — 2H00 MIN x2' },
    { category: 'SOUTIEN', level: 'PRIMAIRE (CP-CE1-CE2-CM1-CM2-6ème)', subject: 'MATHS', price: 0, description: '2 S --- 2H00 MIN x2' },
    { category: 'SOUTIEN', level: 'PRIMAIRE (CP-CE1-CE2-CM1-CM2-6ème)', subject: 'ARABE', price: 0, description: '2 S --- 2H00 MIN x2' },
    { category: 'SOUTIEN', level: 'PRIMAIRE (CP-CE1-CE2-CM1-CM2-6ème)', subject: 'FRANÇAIS', price: 0, description: '2 S --- 2H00 MIN x2' },
    { category: 'SOUTIEN', level: 'PRIMAIRE (CP-CE1-CE2)', subject: 'FRANÇAIS COMMUNICATION', price: 0, description: '1 S --- 1H30 MIN x2' },
    { category: 'SOUTIEN', level: 'PRIMAIRE (CM1-CM2-6ème)', subject: 'FRANÇAIS COMMUNICATION', price: 0, description: '1 S --- 1H30 MIN x2' },
    { category: 'SOUTIEN', level: 'DIVERS', subject: 'CALCUL MENTAL', price: 0, description: '1 S — 2H00 MIN' },
    { category: 'FORMATION', level: 'FORMATION', subject: 'Coiffure', price: 0, description: 'Formation complète' },
    { category: 'FORMATION', level: 'FORMATION', subject: 'Bureautique', price: 0, description: 'Formation complète' },
    { category: 'FORMATION', level: 'FORMATION', subject: 'E-commerce', price: 0, description: 'Formation complète' },
];

interface RowForm {
    level: string;
    subject: string;
    price: string;
    description: string;
    installments?: number | null;
}

const emptyForm: RowForm = { level: '', subject: '', price: '', description: '' };

export default function PrixPage() {
    const [prices, setPrices] = useState<PriceItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const [editingId, setEditingId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState<RowForm>(emptyForm);
    const [savingId, setSavingId] = useState<string | null>(null);

    const [addingCategory, setAddingCategory] = useState<'SOUTIEN' | 'FORMATION' | 'COMMUNICATION' | null>(null);
    const [addForm, setAddForm] = useState<RowForm>(emptyForm);
    const [adding, setAdding] = useState(false);

    const [deletingId, setDeletingId] = useState<string | null>(null);

    useEffect(() => {
        fetchPricing();
    }, []);

    const notify = (message: string, isError = false) => {
        if (isError) setError(message); else setSuccess(message);
        setTimeout(() => { setError(''); setSuccess(''); }, 3000);
    };

    const fetchPricing = async () => {
        setLoading(true);
        setError('');
        try {
            const res = await api.get('/pricing');
            let items: PriceItem[] = res.data.data || [];

            if (items.length === 0) {
                const seedRes = await api.put('/pricing/bulk', { items: DEFAULT_ITEMS });
                items = seedRes.data.data || [];
            }

            setPrices(items);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Échec du chargement des prix');
        } finally {
            setLoading(false);
        }
    };

    const formationPrices = prices.filter(p => p.category === 'FORMATION');


    const startEdit = (item: PriceItem) => {
        setEditingId(item.id);
        setEditForm({
            level: item.level,
            subject: item.subject,
            price: String(item.price ?? 0),
            description: item.description || '',
            installments: item.installments
        });
    };

    const cancelEdit = () => {
        setEditingId(null);
        setEditForm(emptyForm);
    };

    const saveEdit = async (id: string) => {
        if (!editForm.subject.trim() || !editForm.level.trim()) {
            notify('Le niveau et la matière sont requis', true);
            return;
        }
        setSavingId(id);
        try {
            const res = await api.put(`/pricing/${id}`, {
                level: editForm.level.trim(),
                subject: editForm.subject.trim(),
                price: parseFloat(editForm.price) || 0,
                description: editForm.description.trim(),
                ...(prices.find(p => p.id === id)?.category === 'FORMATION' ? { installments: paymentMonths({ installments: editForm.installments, duration: editForm.description }) } : {})
            });
            const updated = res.data.data;
            setPrices(prev => prev.map(p => (p.id === id ? updated : p)));
            setEditingId(null);
            notify('Prix mis à jour avec succès');
        } catch (err: any) {
            notify(err.response?.data?.message || 'Échec de la mise à jour', true);
        } finally {
            setSavingId(null);
        }
    };

    const deleteItem = async (id: string) => {
        if (!confirm('Supprimer cette matière ?')) return;
        setDeletingId(id);
        try {
            await api.delete(`/pricing/${id}`);
            setPrices(prev => prev.filter(p => p.id !== id));
            notify('Matière supprimée avec succès');
        } catch (err: any) {
            notify(err.response?.data?.message || 'Échec de la suppression', true);
        } finally {
            setDeletingId(null);
        }
    };

    const startAdd = (category: 'SOUTIEN' | 'FORMATION' | 'COMMUNICATION') => {
        setAddingCategory(category);
        setAddForm(category === 'FORMATION' ? { ...emptyForm, level: 'FORMATION' } : emptyForm);
    };

    const cancelAdd = () => {
        setAddingCategory(null);
        setAddForm(emptyForm);
    };

    const submitAdd = async () => {
        if (!addingCategory) return;
        if (!addForm.subject.trim() || !addForm.level.trim()) {
            notify('Le niveau et la matière sont requis', true);
            return;
        }
        setAdding(true);
        try {
            const res = await api.post('/pricing', {
                category: addingCategory,
                level: addForm.level.trim(),
                subject: addForm.subject.trim(),
                price: parseFloat(addForm.price) || 0,
                description: addForm.description.trim(),
                ...(addingCategory === 'FORMATION' ? { installments: paymentMonths({ installments: addForm.installments, duration: addForm.description }) } : {})
            });
            setPrices(prev => [...prev, res.data.data]);
            notify('Matière ajoutée avec succès');
            cancelAdd();
        } catch (err: any) {
            notify(err.response?.data?.message || "Échec de l'ajout", true);
        } finally {
            setAdding(false);
        }
    };

    // Level list of Prix: client classes by cycle (Communication adds AUTRE: people outside school).
    // A level typed before the list existed stays selectable.
    const levelSelect = (value: string, onChange: (level: string) => void, category: string) => {
        const groups = [...PRICING_LEVEL_GROUPS, ...(category === 'COMMUNICATION' ? [{ cycle: 'Hors école', levels: ['AUTRE'] }] : [])];
        const known = groups.some(g => g.levels.includes(value));
        return (
            <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full p-1.5 border rounded text-sm bg-white">
                <option value="">Niveau…</option>
                {value && !known && <option value={value}>{value}</option>}
                {groups.map(g => (
                    <optgroup key={g.cycle} label={g.cycle}>
                        {g.levels.map(l => (
                            <option key={l} value={l}>{l === 'PRIMAIRE' || l === 'COLLÈGE' || l === 'LYCÉE' ? `${l} (toutes les classes)` : l === 'DIVERS' ? 'DIVERS (tous les niveaux)' : l === 'AUTRE' ? 'AUTRE (adultes, hors école)' : l}</option>
                        ))}
                    </optgroup>
                ))}
            </select>
        );
    };

    // Rename a whole level (every subject listed under it)
    const [renamingLevel, setRenamingLevel] = useState<{ category: string; from: string; to: string } | null>(null);
    const saveLevelRename = async () => {
        if (!renamingLevel) return;
        const { category, from, to } = renamingLevel;
        if (!to.trim() || to === from) { setRenamingLevel(null); return; }
        const items = prices.filter(p => p.category === category && p.level === from);
        try {
            const updated = await Promise.all(items.map(item => api.put(`/pricing/${item.id}`, { level: to.trim() }).then(res => res.data.data)));
            setPrices(prev => prev.map(p => updated.find(u => u.id === p.id) || p));
            notify(`Niveau modifié : ${from} → ${to} (${items.length} ligne${items.length > 1 ? 's' : ''})`);
            setRenamingLevel(null);
        } catch (err: any) {
            notify(err.response?.data?.message || 'Échec de la modification du niveau', true);
        }
    };

    // One price table per monthly department (subjects by level)
    const renderLevelSection = (category: 'SOUTIEN' | 'COMMUNICATION', title: string, subtitle: string, addLabel: string) => {
        const grouped = prices.filter(p => p.category === category).reduce((acc, item) => {
            if (!acc[item.level]) acc[item.level] = [];
            acc[item.level].push(item);
            return acc;
        }, {} as Record<string, PriceItem[]>);
        // Level × subject table (Soutien scolaire, Communication)
        return (
                    <div className="bg-white rounded-2xl shadow-lg p-6 phone:p-4 border border-gray-200">
                        <div className="flex items-center justify-between mb-6 phone:flex-wrap phone:gap-3">
                            <div className="flex items-center gap-3">
                                <div className="bg-purple-100 p-2 rounded-lg">
                                    <BookOpen className="text-purple-600" size={24} />
                                </div>
                                <div>
                                    <h2 className="text-2xl font-bold text-gray-800">{title}</h2>
                                    <p className="text-sm text-gray-500">{subtitle}</p>
                                </div>
                            </div>
                            <button
                                onClick={() => startAdd(category)}
                                className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-semibold text-sm transition-colors"
                            >
                                <Plus size={16} />
                                {addLabel}
                            </button>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="table-compact w-full border-collapse">
                                <thead>
                                    <tr className="bg-gradient-to-r from-purple-100 to-purple-50 border-b-2 border-purple-200">
                                        <th className="text-left py-3 px-4 font-bold text-gray-700 border border-gray-200">NIVEAU</th>
                                        <th className="text-left py-3 px-4 font-bold text-gray-700 border border-gray-200">MATIÈRE</th>
                                        <th className="text-left py-3 px-4 font-bold text-gray-700 border border-gray-200">VOL. HORAIRE</th>
                                        <th className="text-right py-3 px-4 font-bold text-gray-700 border border-gray-200">PRIX (DH)</th>
                                        <th className="text-right py-3 px-4 font-bold text-gray-700 border border-gray-200">ACTIONS</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {Object.entries(grouped).sort(([a], [b]) => pricingLevelOrder(a) - pricingLevelOrder(b)).map(([niveau, items]) => (
                                        items.map((item, index) => (
                                            <tr key={item.id} className="hover:bg-purple-50 transition-colors border-b border-gray-100">
                                                {index === 0 && (
                                                    <td
                                                        rowSpan={items.length}
                                                        className="py-4 px-4 font-bold text-purple-700 bg-purple-50 border border-gray-200 align-top"
                                                    >
                                                        {renamingLevel?.category === category && renamingLevel.from === niveau ? (
                                                            <div className="space-y-2 font-normal">
                                                                {levelSelect(renamingLevel.to, to => setRenamingLevel(r => r && { ...r, to }), category)}
                                                                <div className="flex gap-1">
                                                                    <button type="button" onClick={saveLevelRename} className="p-1.5 text-green-600 hover:bg-green-100 rounded" title="Enregistrer"><Check size={14} /></button>
                                                                    <button type="button" onClick={() => setRenamingLevel(null)} className="p-1.5 text-gray-500 hover:bg-gray-100 rounded" title="Annuler"><X size={14} /></button>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div className="flex items-start justify-between gap-2">
                                                                <span>{niveau}</span>
                                                                <button type="button" onClick={() => setRenamingLevel({ category, from: niveau, to: niveau })} className="p-1 text-purple-400 hover:text-purple-700 hover:bg-purple-100 rounded" title="Modifier le niveau (toutes les matières de ce niveau)">
                                                                    <Edit2 size={13} />
                                                                </button>
                                                            </div>
                                                        )}
                                                    </td>
                                                )}
                                                {editingId === item.id ? (
                                                    <>
                                                        <td className="py-2 px-4 border border-gray-200 space-y-1">
                                                            {/* Moving one subject to another level */}
                                                            {levelSelect(editForm.level, level => setEditForm(f => ({ ...f, level })), category)}
                                                            <input
                                                                value={editForm.subject}
                                                                onChange={(e) => setEditForm(f => ({ ...f, subject: e.target.value }))}
                                                                className="w-full p-1.5 border rounded text-sm"
                                                            />
                                                        </td>
                                                        <td className="py-2 px-4 border border-gray-200">
                                                            <input
                                                                value={editForm.description}
                                                                onChange={(e) => setEditForm(f => ({ ...f, description: e.target.value }))}
                                                                className="w-full p-1.5 border rounded text-sm"
                                                            />
                                                        </td>
                                                        <td className="py-2 px-4 border border-gray-200">
                                                            <input
                                                                type="number"
                                                                value={editForm.price}
                                                                onChange={(e) => setEditForm(f => ({ ...f, price: e.target.value }))}
                                                                className="w-full p-1.5 border rounded text-sm text-right"
                                                            />
                                                        </td>
                                                        <td className="py-2 px-4 text-right border border-gray-200">
                                                            <div className="flex items-center justify-end gap-2">
                                                                <button
                                                                    onClick={() => saveEdit(item.id)}
                                                                    disabled={savingId === item.id}
                                                                    className="p-2 bg-green-100 text-green-600 rounded-lg hover:bg-green-200 disabled:opacity-50"
                                                                >
                                                                    {savingId === item.id ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                                                                </button>
                                                                <button
                                                                    onClick={cancelEdit}
                                                                    className="p-2 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200"
                                                                >
                                                                    <X size={14} />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </>
                                                ) : (
                                                    <>
                                                        <td className="py-4 px-4 font-medium text-gray-800 border border-gray-200">{item.subject}</td>
                                                        <td className="py-4 px-4 text-sm text-gray-600 border border-gray-200">{item.description}</td>
                                                        <td className="py-4 px-4 text-right font-semibold text-gray-800 border border-gray-200">{item.price} DH</td>
                                                        <td className="py-4 px-4 text-right border border-gray-200">
                                                            <div className="flex items-center justify-end gap-2">
                                                                <button
                                                                    onClick={() => startEdit(item)}
                                                                    className="p-2 bg-purple-100 text-purple-600 rounded-lg hover:bg-purple-200"
                                                                >
                                                                    <Edit2 size={14} />
                                                                </button>
                                                                <button
                                                                    onClick={() => deleteItem(item.id)}
                                                                    disabled={deletingId === item.id}
                                                                    className="p-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 disabled:opacity-50"
                                                                >
                                                                    {deletingId === item.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </>
                                                )}
                                            </tr>
                                        ))
                                    ))}

                                    {addingCategory === category && (
                                        <tr className="bg-purple-50/50 border-b border-gray-100">
                                            <td className="py-2 px-4 border border-gray-200">
                                                {levelSelect(addForm.level, level => setAddForm(f => ({ ...f, level })), category)}
                                            </td>
                                            <td className="py-2 px-4 border border-gray-200">
                                                <input
                                                    value={addForm.subject}
                                                    onChange={(e) => setAddForm(f => ({ ...f, subject: e.target.value }))}
                                                    placeholder={category === 'COMMUNICATION' ? 'Langue' : 'Matière'}
                                                    className="w-full p-1.5 border rounded text-sm"
                                                />
                                            </td>
                                            <td className="py-2 px-4 border border-gray-200">
                                                <input
                                                    value={addForm.description}
                                                    onChange={(e) => setAddForm(f => ({ ...f, description: e.target.value }))}
                                                    placeholder="Volume horaire"
                                                    className="w-full p-1.5 border rounded text-sm"
                                                />
                                            </td>
                                            <td className="py-2 px-4 border border-gray-200">
                                                <input
                                                    type="number"
                                                    value={addForm.price}
                                                    onChange={(e) => setAddForm(f => ({ ...f, price: e.target.value }))}
                                                    placeholder="0"
                                                    className="w-full p-1.5 border rounded text-sm text-right"
                                                />
                                            </td>
                                            <td className="py-2 px-4 text-right border border-gray-200">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button
                                                        onClick={submitAdd}
                                                        disabled={adding}
                                                        className="p-2 bg-green-100 text-green-600 rounded-lg hover:bg-green-200 disabled:opacity-50"
                                                    >
                                                        {adding ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                                                    </button>
                                                    <button
                                                        onClick={cancelAdd}
                                                        className="p-2 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200"
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
        );
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl phone:text-2xl font-bold text-gray-800">Gestion des Prix</h1>
                    <p className="text-gray-600 mt-1">Configurez les tarifs pour les cours et formations</p>
                </div>
                <div className="bg-green-100 p-3 rounded-lg">
                    <DollarSign className="text-green-600" size={32} />
                </div>
            </div>

            {success && (
                <div className="bg-green-50 text-green-600 p-4 rounded-xl border border-green-100 flex items-center gap-3">
                    <CheckCircle size={20} />
                    {success}
                </div>
            )}
            {error && (
                <div className="bg-red-50 text-red-600 p-4 rounded-xl border border-red-100 flex items-center gap-3">
                    <AlertCircle size={20} />
                    {error}
                </div>
            )}

            {loading ? (
                <div className="flex items-center justify-center py-20 text-gray-400">
                    <Loader2 className="animate-spin mr-2" size={24} />
                    Chargement des prix...
                </div>
            ) : (
                <>
                    {renderLevelSection('SOUTIEN', 'Soutien Scolaire', 'Prix par niveau et matière', 'Ajouter une matière')}

                    {renderLevelSection('COMMUNICATION', 'Communication (langues)', 'Prix mensuel par niveau ou classe (1 ASC, 2 BAC…, ou Autre) et langue : Français, Anglais, Allemand…', 'Ajouter une langue')}

                    {/* Formations Professionnelles */}
                    <div className="bg-white rounded-2xl shadow-lg p-6 phone:p-4 border border-gray-200">
                        <div className="flex items-center justify-between mb-6 phone:flex-wrap phone:gap-3">
                            <div className="flex items-center gap-3">
                                <div className="bg-orange-100 p-2 rounded-lg">
                                    <GraduationCap className="text-orange-600" size={24} />
                                </div>
                                <div>
                                    <h2 className="text-2xl font-bold text-gray-800">Formations Professionnelles</h2>
                                    <p className="text-sm text-gray-500">Prix total de chaque formation, payé par mois ou direct</p>
                                </div>
                            </div>
                            <button
                                onClick={() => startAdd('FORMATION')}
                                className="flex items-center gap-2 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg font-semibold text-sm transition-colors"
                            >
                                <Plus size={16} />
                                Ajouter une formation
                            </button>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="table-compact w-full border-collapse">
                                <thead>
                                    <tr className="bg-gradient-to-r from-orange-100 to-orange-50 border-b-2 border-orange-200">
                                        <th className="text-left py-3 px-4 font-bold text-gray-700 border border-gray-200">FORMATION</th>
                                        <th className="text-left py-3 px-4 font-bold text-gray-700 border border-gray-200">DURÉE</th>
                                        <th className="text-right py-3 px-4 font-bold text-gray-700 border border-gray-200">PRIX TOTAL (DH)</th>
                                        <th className="text-left py-3 px-4 font-bold text-gray-700 border border-gray-200">PAIEMENT</th>
                                        <th className="text-right py-3 px-4 font-bold text-gray-700 border border-gray-200">ACTIONS</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {formationPrices.map((item) => (
                                        <tr key={item.id} className="hover:bg-orange-50 transition-colors border-b border-gray-100">
                                            {editingId === item.id ? (
                                                <>
                                                    <td className="py-2 px-4 border border-gray-200">
                                                        <input
                                                            value={editForm.subject}
                                                            onChange={(e) => setEditForm(f => ({ ...f, subject: e.target.value }))}
                                                            className="w-full p-1.5 border rounded text-sm"
                                                        />
                                                    </td>
                                                    <td className="py-2 px-4 border border-gray-200">
                                                        <input
                                                            value={editForm.description}
                                                            onChange={(e) => setEditForm(f => ({ ...f, description: e.target.value }))}
                                                            className="w-full p-1.5 border rounded text-sm"
                                                        />
                                                    </td>
                                                    <td className="py-2 px-4 border border-gray-200">
                                                        <input
                                                            type="number"
                                                            value={editForm.price}
                                                            onChange={(e) => setEditForm(f => ({ ...f, price: e.target.value }))}
                                                            className="w-full p-1.5 border rounded text-sm text-right"
                                                        />
                                                    </td>
                                                    <td className="py-2 px-4 border border-gray-200 min-w-[210px]">
                                                        <PaymentModePicker months={paymentMonths({ installments: editForm.installments, duration: editForm.description })} price={Number(editForm.price) || 0} duration={editForm.description}
                                                            onChange={(installments) => setEditForm(f => ({ ...f, installments }))} />
                                                    </td>
                                                    <td className="py-2 px-4 text-right border border-gray-200">
                                                        <div className="flex items-center justify-end gap-2">
                                                            <button
                                                                onClick={() => saveEdit(item.id)}
                                                                disabled={savingId === item.id}
                                                                className="p-2 bg-green-100 text-green-600 rounded-lg hover:bg-green-200 disabled:opacity-50"
                                                            >
                                                                {savingId === item.id ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                                                            </button>
                                                            <button
                                                                onClick={cancelEdit}
                                                                className="p-2 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200"
                                                            >
                                                                <X size={14} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </>
                                            ) : (
                                                <>
                                                    <td className="py-4 px-4 font-medium text-gray-800 border border-gray-200">{item.subject}</td>
                                                    <td className="py-4 px-4 text-sm text-gray-600 border border-gray-200">{item.description}</td>
                                                    <td className="py-4 px-4 text-right font-semibold text-gray-800 border border-gray-200">{item.price} DH</td>
                                                    <td className="py-4 px-4 text-sm text-gray-600 border border-gray-200 whitespace-nowrap">
                                                        {paymentMonths({ installments: item.installments, duration: item.description }) > 1
                                                            ? `Par mois : ${paymentMonths({ installments: item.installments, duration: item.description })} × ${dh(firstInstallment(item.price, paymentMonths({ installments: item.installments, duration: item.description })))}`
                                                            : 'Direct'}
                                                    </td>
                                                    <td className="py-4 px-4 text-right border border-gray-200">
                                                        <div className="flex items-center justify-end gap-2">
                                                            <button
                                                                onClick={() => startEdit(item)}
                                                                className="p-2 bg-orange-100 text-orange-600 rounded-lg hover:bg-orange-200"
                                                            >
                                                                <Edit2 size={14} />
                                                            </button>
                                                            <button
                                                                onClick={() => deleteItem(item.id)}
                                                                disabled={deletingId === item.id}
                                                                className="p-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 disabled:opacity-50"
                                                            >
                                                                {deletingId === item.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                                                            </button>
                                                        </div>
                                                    </td>
                                                </>
                                            )}
                                        </tr>
                                    ))}

                                    {addingCategory === 'FORMATION' && (
                                        <tr className="bg-orange-50/50 border-b border-gray-100">
                                            <td className="py-2 px-4 border border-gray-200">
                                                <input
                                                    value={addForm.subject}
                                                    onChange={(e) => setAddForm(f => ({ ...f, subject: e.target.value }))}
                                                    placeholder="Nom de la formation"
                                                    className="w-full p-1.5 border rounded text-sm"
                                                />
                                            </td>
                                            <td className="py-2 px-4 border border-gray-200">
                                                <input
                                                    value={addForm.description}
                                                    onChange={(e) => setAddForm(f => ({ ...f, description: e.target.value }))}
                                                    placeholder="Ex : 6 mois"
                                                    className="w-full p-1.5 border rounded text-sm"
                                                />
                                            </td>
                                            <td className="py-2 px-4 border border-gray-200">
                                                <input
                                                    type="number"
                                                    value={addForm.price}
                                                    onChange={(e) => setAddForm(f => ({ ...f, price: e.target.value }))}
                                                    placeholder="0"
                                                    className="w-full p-1.5 border rounded text-sm text-right"
                                                />
                                            </td>
                                            <td className="py-2 px-4 border border-gray-200 min-w-[210px]">
                                                <PaymentModePicker months={paymentMonths({ installments: addForm.installments, duration: addForm.description })} price={Number(addForm.price) || 0} duration={addForm.description}
                                                    onChange={(installments) => setAddForm(f => ({ ...f, installments }))} />
                                            </td>
                                            <td className="py-2 px-4 text-right border border-gray-200">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button
                                                        onClick={submitAdd}
                                                        disabled={adding}
                                                        className="p-2 bg-green-100 text-green-600 rounded-lg hover:bg-green-200 disabled:opacity-50"
                                                    >
                                                        {adding ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                                                    </button>
                                                    <button
                                                        onClick={cancelAdd}
                                                        className="p-2 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200"
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
