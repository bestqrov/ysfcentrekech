'use client';

import Link from 'next/link';
import { Plus } from 'lucide-react';
import FormationInscritsList from '@/components/formation/FormationInscritsList';

export default function SecretaryFormationPage() {
    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between phone:flex-wrap phone:gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Inscrits Formation Pro</h1>
                    <p className="text-gray-500 mt-1">Liste des stagiaires et de leurs paiements</p>
                </div>
                <Link
                    href="/secretary/formation-pro/inscription"
                    className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-700"
                >
                    <Plus size={18} /> Nouvelle Inscription
                </Link>
            </div>
            <FormationInscritsList />
        </div>
    );
}
