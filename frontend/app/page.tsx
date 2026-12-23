'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import useAuthStore from '@/store/useAuthStore';
import { homeFor } from '@/lib/homeFor';

// Root address: logged-in users go to their dashboard, others to the login page
export default function HomePage() {
    const router = useRouter();
    const user = useAuthStore(s => s.user);
    const token = useAuthStore(s => s.accessToken);
    const loading = useAuthStore(s => s.loading);

    useEffect(() => {
        if (loading) return;
        router.replace(token && user ? homeFor(user.role) : '/login');
    }, [loading, token, user, router]);

    return (
        <div className="flex items-center justify-center min-h-screen">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
    );
}
