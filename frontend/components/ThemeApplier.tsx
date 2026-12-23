'use client';

import { useEffect } from 'react';
import { applyTheme } from '@/lib/theme';
import { readCachedProfile, fetchSchoolProfile, SCHOOL_PROFILE_EVENT } from '@/hooks/useSchoolProfile';

// Applies the centre's appearance (Paramètres › Thème) whenever the school
// profile is loaded or saved
export default function ThemeApplier() {
    useEffect(() => {
        const apply = () => applyTheme(readCachedProfile().theme);
        apply();
        fetchSchoolProfile(); // shared request; fires SCHOOL_PROFILE_EVENT when loaded
        window.addEventListener(SCHOOL_PROFILE_EVENT, apply);
        return () => window.removeEventListener(SCHOOL_PROFILE_EVENT, apply);
    }, []);
    return null;
}
