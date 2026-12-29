'use client';

import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeftRight, Briefcase, CalendarDays, GraduationCap, Home, LayoutGrid, Receipt, ScanLine, UserPlus, Wallet } from 'lucide-react';
import BottomNav, { BottomNavItem } from './BottomNav';
import useAuthStore from '@/store/useAuthStore';
import useUiStore from '@/store/useUiStore';
import { hasPermission, sectionForPath } from '@/lib/secretaryPermissions';

const ADMIN = [
    { label: 'Élèves', icon: GraduationCap, path: '/admin/students' },
    { label: 'Finance', icon: ArrowLeftRight, path: '/admin/finance/transactions' },
];
// In order of use: the first two the admin opened for her are shown
const SECRETARY = [
    { label: 'Élèves', icon: GraduationCap, path: '/secretary/students' },
    { label: 'Encaisser', icon: Wallet, path: '/secretary/soutien-scolaire/mensualite' },
    { label: 'Reçus', icon: Receipt, path: '/secretary/recus' },
    { label: 'Inscrire', icon: UserPlus, path: '/secretary/inscriptions' },
    { label: 'Formation', icon: Briefcase, path: '/secretary/formation-pro' },
    { label: 'Emploi', icon: CalendarDays, path: '/secretary/emploi-du-temps' },
];

// Bottom bar of the admin and secretary spaces
export default function StaffBottomNav({ role }: { role: 'ADMIN' | 'SECRETARY' }) {
    const router = useRouter();
    const pathname = (usePathname() || '').replace(/\/+$/, '');
    const permissions = useAuthStore(s => s.user?.permissions);
    const { menuOpen, setMenuOpen } = useUiStore();

    const home = role === 'ADMIN' ? '/admin' : '/secretary';
    const open = (path: string) => {
        const section = role === 'SECRETARY' ? sectionForPath(path) : null;
        return !section || hasPermission(permissions, section.key);
    };
    const link = (l: { label: string; icon: any; path: string }, main = false): BottomNavItem => ({
        id: l.path, label: l.label, icon: l.icon, main, active: !menuOpen && pathname === l.path, onClick: () => router.push(l.path),
    });

    const [first, second] = (role === 'ADMIN' ? ADMIN : SECRETARY).filter(l => open(l.path));
    const items = [link({ label: 'Accueil', icon: Home, path: home })];
    if (first) items.push(link(first));
    if (open(`${home}/pointage`)) items.push(link({ label: 'Scanner', icon: ScanLine, path: `${home}/pointage` }, true));
    if (second) items.push(link(second));
    // "Plus" is lit on every page that has no button of its own
    const elsewhere = !items.some(i => i.active);
    items.push({ id: 'more', label: 'Plus', icon: LayoutGrid, active: menuOpen || elsewhere, onClick: () => setMenuOpen(true) });

    return <BottomNav items={items} />;
}
