import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { getDefaultLogo } from '@/lib/branding';
import type { AppTheme } from '@/lib/theme';

export interface SchoolProfile {
    schoolName: string;
    logo?: string | null;
    logoUrl?: string | null;
    director?: string;
    address?: string;
    city?: string;
    phone?: string;
    email?: string;
    theme?: AppTheme | null;
}

export const SCHOOL_PROFILE_KEY = 'school-profile';
export const SCHOOL_PROFILE_EVENT = 'school-profile-updated';
export const DEFAULT_SCHOOL_NAME = 'YOUMED Académie Privée';

// Fill missing values so every page gets the same fallbacks.
export const normalizeProfile = (raw: any): SchoolProfile => ({
    schoolName: raw?.schoolName || DEFAULT_SCHOOL_NAME,
    logo: raw?.logo || raw?.logoUrl || getDefaultLogo(),
    director: raw?.director || '',
    address: raw?.address || '',
    city: raw?.city || '',
    phone: raw?.phone || '',
    email: raw?.email || '',
    theme: raw?.theme || null,
});

export const readCachedProfile = (): SchoolProfile => {
    try {
        const saved = typeof window !== 'undefined' ? localStorage.getItem(SCHOOL_PROFILE_KEY) : null;
        return normalizeProfile(saved ? JSON.parse(saved) : null);
    } catch {
        return normalizeProfile(null);
    }
};

// Store the profile locally and tell every mounted component.
export const cacheProfile = (raw: any) => {
    const profile = normalizeProfile(raw);
    // Keep the uploaded logo only; the default logo is recomputed on each read.
    const toStore = { ...profile, logo: raw?.logo || null };
    localStorage.setItem(SCHOOL_PROFILE_KEY, JSON.stringify(toStore));
    window.dispatchEvent(new Event(SCHOOL_PROFILE_EVENT));
    return profile;
};

// One server request per page load, shared by every component using the hook.
let inflight: Promise<SchoolProfile | null> | null = null;
export const fetchSchoolProfile = (force = false): Promise<SchoolProfile | null> => {
    if (!inflight || force) {
        inflight = api
            .get('/settings/public')
            .then((res) => (res.data?.success ? cacheProfile(res.data.data) : null))
            .catch((err) => {
                console.error('Failed to load school profile from server:', err);
                return null;
            });
    }
    return inflight;
};

export function useSchoolProfile() {
    const [profile, setProfile] = useState<SchoolProfile>(() => normalizeProfile(null));
    const [loading, setLoading] = useState(true);

    const loadProfile = () => setProfile(readCachedProfile());

    const refreshProfile = async () => {
        await fetchSchoolProfile(true);
        loadProfile();
    };

    useEffect(() => {
        loadProfile();
        fetchSchoolProfile().finally(() => {
            loadProfile();
            setLoading(false);
        });

        const handleStorageChange = (e: StorageEvent) => {
            if (e.key === SCHOOL_PROFILE_KEY) loadProfile();
        };
        window.addEventListener('storage', handleStorageChange);
        window.addEventListener(SCHOOL_PROFILE_EVENT, loadProfile);

        return () => {
            window.removeEventListener('storage', handleStorageChange);
            window.removeEventListener(SCHOOL_PROFILE_EVENT, loadProfile);
        };
    }, []);

    return { profile, loading, refreshProfile };
}
