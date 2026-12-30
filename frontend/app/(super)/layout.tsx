'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { DatabaseBackup, KeyRound, LayoutDashboard, LogOut } from 'lucide-react';
import { RequireRole } from '@/components/auth/RequireRole';
import useAuthStore from '@/store/useAuthStore';

const TABS = [{ href: '/comptes', label: 'Comptes', icon: KeyRound }, { href: '/sauvegardes', label: 'Sauvegardes', icon: DatabaseBackup }];

// Super admin: accounts and backups
export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
    const path = usePathname();
    return (
        <RequireRole allowedRoles={['SUPER_ADMIN']}>
            <div className="min-h-screen bg-slate-50 text-gray-900">
                <header className="safe-top sticky top-0 z-20 bg-white border-b border-gray-200">
                    <div className="max-w-3xl mx-auto h-16 px-4 flex items-center gap-2">
                        <img src="/assets/arwaeduc-logo.webp" alt="ArwaEduc" width={800} height={431} className="h-11 w-auto" />
                        <span className="flex-1" />
                        <Link href="/admin" className="h-11 px-3 rounded-xl flex items-center gap-2 text-sm font-semibold text-gray-700 hover:bg-gray-100"><LayoutDashboard size={18} /> Tableau de bord</Link>
                        <button type="button" onClick={() => useAuthStore.getState().logout()} aria-label="Déconnexion" className="w-11 h-11 rounded-xl flex items-center justify-center text-red-600 hover:bg-red-50"><LogOut size={19} /></button>
                    </div>
                    <nav className="max-w-3xl mx-auto px-4 flex gap-2">
                        {TABS.map(({ href, label, icon: Icon }) => (
                            <Link key={href} href={href} aria-current={path === href ? 'page' : undefined} className={`h-12 px-3 flex items-center gap-2 border-b-2 text-sm font-semibold ${path === href ? 'border-blue-600 text-blue-700' : 'border-transparent text-gray-600 hover:text-gray-900'}`}><Icon size={18} /> {label}</Link>
                        ))}
                    </nav>
                </header>
                <main className="max-w-3xl mx-auto px-4 py-5 pb-12">{children}</main>
            </div>
        </RequireRole>
    );
}
