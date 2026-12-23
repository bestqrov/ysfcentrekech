'use client';

import { Clock, Lock } from 'lucide-react';
import useAuthStore from '@/store/useAuthStore';

// Trial / subscription notice at the top of the dashboard
export default function CentreBanner() {
    const centre = useAuthStore(s => s.centre);
    if (!centre) return null;

    if (!centre.access.ok) {
        return (
            <div className="mb-6 flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-3 text-red-800">
                <Lock size={20} className="shrink-0" />
                <p className="text-sm font-semibold">{centre.access.reason} Vos données restent consultables, mais les modifications sont bloquées.</p>
            </div>
        );
    }
    if (centre.status === 'TRIAL' && centre.daysLeft !== null) {
        return (
            <div className="mb-6 flex items-center gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 px-5 py-3 text-indigo-900">
                <Clock size={20} className="shrink-0" />
                <p className="text-sm font-semibold">
                    Essai gratuit : {centre.daysLeft} jour{centre.daysLeft > 1 ? 's' : ''} restant{centre.daysLeft > 1 ? 's' : ''}.
                    {' '}Limites de l&apos;essai : {centre.limits.STUDENT} élèves, {centre.limits.TEACHER} professeurs.
                </p>
            </div>
        );
    }
    return null;
}
