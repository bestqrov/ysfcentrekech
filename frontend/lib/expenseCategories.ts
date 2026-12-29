import { Home, LucideIcon, Package, Plus, Receipt, Users, Wifi, Zap } from 'lucide-react';

export interface Transaction { id: string; type: 'INCOME' | 'EXPENSE'; amount: number; category: string; description: string; date: string }

export const OTHER = 'Autre';
export const EXPENSE_CATEGORIES: { name: string; icon: LucideIcon; suggestions: string[] }[] = [
    { name: 'Loyer', icon: Home, suggestions: ['Loyer', 'Caution', 'Syndic'] },
    { name: 'Personnel', icon: Users, suggestions: ['Salaire', 'Avance sur salaire', 'Prime', 'CNSS', 'Femme de ménage', 'Gardien'] },
    { name: 'Électricité et eau', icon: Zap, suggestions: ['Facture électricité', 'Facture eau', 'Recharge compteur'] },
    { name: 'Abonnements', icon: Wifi, suggestions: ['Internet', 'Téléphone', 'Logiciel', 'Hébergement du site'] },
    { name: 'Factures et comptabilité', icon: Receipt, suggestions: ['Comptable', 'Impôts et taxes', 'Assurance', 'Frais bancaires'] },
    { name: 'Logistique et équipement', icon: Package, suggestions: ['Fournitures', 'Imprimante et encre', 'Mobilier', 'Réparation', 'Transport', 'Nettoyage'] },
    { name: OTHER, icon: Plus, suggestions: [] },
];
// Paid to one employee: the form asks who
export const FOR_EMPLOYEE = ['Salaire', 'Avance sur salaire', 'Prime'];

export const plain = (s?: string | null) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

// Expenses written before the list existed, and the salaries page ("Salaire")
export const categoryOf = (t: Transaction) => {
    const c = plain(t.category);
    if (c === 'salaire') return 'Personnel';
    return EXPENSE_CATEGORIES.find(e => plain(e.name) === c)?.name || OTHER;
};

const isExpense = (t: Transaction, category: string) => t.type === 'EXPENSE' && categoryOf(t) === category;
const newestFirst = (a: Transaction, b: Transaction) => +new Date(b.date) - +new Date(a.date);

// What to propose for a category: the descriptions used most come first
export const suggestionsFor = (category: string, transactions: Transaction[]) => {
    const list = new Map((EXPENSE_CATEGORIES.find(c => c.name === category)?.suggestions || []).map((text, i) => [plain(text), { text, used: 0, order: i }]));
    for (const t of transactions) {
        if (!isExpense(t, category) || !plain(t.description)) continue;
        // "Salaire - Nom" counts for "Salaire": one button, not one per employee
        const key = plain(FOR_EMPLOYEE.find(f => category === 'Personnel' && plain(t.description).startsWith(plain(f))) || t.description);
        const known = list.get(key);
        if (known) known.used++; else list.set(key, { text: t.description.trim(), used: 1, order: 99 });
    }
    return Array.from(list.values()).sort((a, b) => b.used - a.used || a.order - b.order).slice(0, 8).map(s => s.text);
};

// Earlier expenses for the same thing. For an employee, the name is enough: the
// salaries page writes "Salaire Prof: Nom (2026-12)".
export const sameExpenses = (transactions: Transaction[], category: string, description: string, employee?: string) => {
    if (!plain(description)) return [];
    const kind = employee && FOR_EMPLOYEE.find(f => plain(description).startsWith(plain(f)));
    return transactions.filter(t => {
        if (!isExpense(t, category)) return false;
        const d = plain(t.description);
        if (!kind) return d === plain(description);
        const rest = d.slice(plain(kind).length).replace(/^ (prof|secretaire):/, '').replace(/^ - /, '').replace(/ \(.*$/, '').trim();
        return d.startsWith(plain(kind)) && rest === plain(employee);
    }).sort(newestFirst);
};
