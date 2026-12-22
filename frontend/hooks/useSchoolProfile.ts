import { useState, useEffect } from 'react';
import { getDefaultLogo } from '@/lib/branding';

export interface SchoolProfile {
    schoolName: string;
    logo?: string | null;
    logoUrl?: string | null;
    director?: string;
    email?: string;
    phone?: string;
    address?: string;
}

export function useSchoolProfile() {
    const [profile, setProfile] = useState<SchoolProfile>({
        schoolName: 'INSTITUT YOUMED', // Default
        logo: getDefaultLogo()
    });
    const [loading, setLoading] = useState(true);

    const loadProfile = () => {
        try {
            const savedProfile = localStorage.getItem('school-profile');
            if (savedProfile) {
                const parsed = JSON.parse(savedProfile);
                setProfile({
                    ...parsed,
                    schoolName: parsed.schoolName || 'INSTITUT YOUMED',
                    logo: parsed.logo || parsed.logoUrl || getDefaultLogo() // Handle both legacy keys
                });
            }
        } catch (error) {
            console.error('Failed to load school profile:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadProfile();

        // Listen for updates from other components
        const handleStorageChange = (e: StorageEvent) => {
            if (e.key === 'school-profile') {
                loadProfile();
            }
        };

        // Custom event for same-window updates
        const handleCustomUpdate = () => loadProfile();

        window.addEventListener('storage', handleStorageChange);
        window.addEventListener('school-profile-updated', handleCustomUpdate);

        return () => {
            window.removeEventListener('storage', handleStorageChange);
            window.removeEventListener('school-profile-updated', handleCustomUpdate);
        };
    }, []);

    return { profile, loading, refreshProfile: loadProfile };
}
