'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { UserRole } from '@/types';

interface RequireRoleProps {
    children: React.ReactNode;
    allowedRoles: UserRole[];
}

export function RequireRole({ children, allowedRoles }: RequireRoleProps) {
    const router = useRouter();
    const { user, isLoading, isAuthenticated } = useAuth();
    // The pre-rendered HTML has no access to the stored token, so render the same
    // spinner on the server and on the first client render (avoids hydration errors).
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);

    useEffect(() => {
        if (mounted && !isLoading) {
            if (!isAuthenticated) {
                router.push('/login');
            } else if (user && !allowedRoles.includes(user.role) && user.role !== 'SUPER_ADMIN') {
                // Redirect to appropriate dashboard
                if (user.role === 'ADMIN') {
                    router.push('/admin');
                } else if (user.role === 'SECRETARY') {
                    router.push('/secretary');
                } else if (user.role === 'TEACHER') {
                    router.push('/teacher');
                }
            }
        }
    }, [mounted, user, isLoading, isAuthenticated, allowedRoles, router]);

    if (!mounted || isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <LoadingSpinner size="lg" />
            </div>
        );
    }

    if (!isAuthenticated || !user || (!allowedRoles.includes(user.role) && user.role !== 'SUPER_ADMIN')) {
        return null;
    }

    return <>{children}</>;
}
