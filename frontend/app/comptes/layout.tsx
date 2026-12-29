'use client';

import Link from 'next/link';
import { LayoutDashboard, LogOut } from 'lucide-react';
import { RequireRole } from '@/components/auth/RequireRole';
import useAuthStore from '@/store/useAuthStore';

// Super admin: recovery of the accounts
export default function AccountsLayout({ children }: { children: React.ReactNode }) {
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
                </header>
                <main className="max-w-3xl mx-auto px-4 py-5 pb-12">{children}</main>
            </div>
        </RequireRole>
    );
}
