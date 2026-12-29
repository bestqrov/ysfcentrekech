'use client';

import { usePathname } from 'next/navigation';
import PlatformFooter from '@/components/PlatformFooter';
import StaffBottomNav from '@/components/mobile/StaffBottomNav';
import { RequireRole } from '@/components/auth/RequireRole';
import { Sidebar } from '@/components/Sidebar';

import TopBar from '@/components/TopBar';
import CentreBanner from '@/components/CentreBanner';

export default function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();

    return (
        <RequireRole allowedRoles={['ADMIN']}>
            <div className="app-shell flex bg-gray-50 dark:bg-gray-900 transition-colors duration-300">
                <Sidebar currentPath={pathname} />
                <div className="flex-1 flex flex-col min-w-0">
                    <TopBar />
                    <main className="flex-1 overflow-y-auto pt-topbar">
                        <div className="container mx-auto p-8 phone:px-4 phone:py-5">
                            <CentreBanner />
                            {children}
                        </div>
                    </main>
                    <PlatformFooter className="max-lg:hidden" />
                    <StaffBottomNav role="ADMIN" />
                </div>
            </div>
        </RequireRole>
    );
}
