'use client';

import { RequireRole } from '@/components/auth/RequireRole';
import PlatformFooter from '@/components/PlatformFooter';
import SchoolLogo from '@/components/SchoolLogo';
import useAuthStore from '@/store/useAuthStore';
import { useSchoolProfile } from '@/hooks/useSchoolProfile';
import { LogOut } from 'lucide-react';

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
    const { profile } = useSchoolProfile();
    const user = useAuthStore(s => s.user);
    return (
        <RequireRole allowedRoles={['TEACHER']}>
            <div className="min-h-screen flex flex-col bg-gradient-to-b from-sky-50 to-slate-50">
                <header className="safe-top sticky top-0 z-20 bg-white/90 backdrop-blur border-b">
                    <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                            <SchoolLogo src={profile.logo} name={profile.schoolName} className="w-12 h-12" />
                            <div className="min-w-0">
                                <p className="text-sm font-bold text-gray-900 truncate">{profile.schoolName}</p>
                                <p className="text-xs text-gray-500 truncate">Espace professeur · {user?.name}</p>
                            </div>
                        </div>
                        <button onClick={() => useAuthStore.getState().logout()} className="max-lg:hidden flex items-center gap-1.5 text-sm font-semibold text-red-600 px-3 py-1.5 rounded-lg hover:bg-red-50">
                            <LogOut size={16} /> Sortir
                        </button>
                    </div>
                </header>
                <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-5 pb-bottom-nav">{children}</main>
                <PlatformFooter className="sticky bottom-0 z-10 max-lg:hidden" />
            </div>
        </RequireRole>
    );
}
