'use client';

import { usePathname } from 'next/navigation';
import PlatformFooter from '@/components/PlatformFooter';
import StaffBottomNav from '@/components/mobile/StaffBottomNav';
import { RequireRole } from '@/components/auth/RequireRole';
import { Sidebar } from '@/components/Sidebar';
import TopBar from '@/components/TopBar';
import CentreBanner from '@/components/CentreBanner';
import { Lock } from 'lucide-react';
import useAuthStore from '@/store/useAuthStore';
import { sectionForPath, hasPermission } from '@/lib/secretaryPermissions';

export default function SecretaryLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const permissions = useAuthStore(state => state.user?.permissions);
    const section = sectionForPath(pathname);
    const blocked = !!section && !hasPermission(permissions, section.key);

    return (
        <RequireRole allowedRoles={['SECRETARY']}>
            <div className="app-shell flex bg-gray-50 dark:bg-gray-900 transition-colors duration-300">
                <Sidebar currentPath={pathname} role="SECRETARY" />
                <div className="flex-1 flex flex-col min-w-0">
                    <TopBar />
                    <main className="flex-1 overflow-y-auto pt-topbar">
                        <div className="container mx-auto p-8 phone:px-4 phone:py-5">
                            <CentreBanner />
                            {blocked ? (
                                <div className="max-w-lg mx-auto mt-16 bg-white border border-gray-200 rounded-2xl p-8 phone:p-4 text-center shadow-sm">
                                    <Lock className="mx-auto mb-4 text-gray-400" size={40} />
                                    <h2 className="text-xl font-bold text-gray-800 mb-2">Accès non autorisé</h2>
                                    <p className="text-gray-500">
                                        La section « {section!.label} » n&apos;est pas ouverte pour votre compte. Demandez à l&apos;administrateur de vous donner cette permission.
                                    </p>
                                </div>
                            ) : children}
                        </div>
                    </main>
                    <PlatformFooter className="max-lg:hidden" />
                    <StaffBottomNav role="SECRETARY" />
                </div>
            </div>
        </RequireRole>
    );
}
