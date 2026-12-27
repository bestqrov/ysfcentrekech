'use client';

import { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import GroupTuitionTab from '@/components/mensualite/GroupTuitionTab';
import PaymentHistoryTab from '@/components/mensualite/PaymentHistoryTab';
import NewPaymentModal from '@/components/mensualite/NewPaymentModal';

// One screen per department: ?type=COMMUNICATION shows the language groups,
// no parameter shows Soutien scolaire (each has its own entry in the menu).
export default function MensualitePage() {
    return (
        <Suspense fallback={null}>
            <MensualiteContent />
        </Suspense>
    );
}

function MensualiteContent() {
    const department: 'SOUTIEN' | 'COMMUNICATION' = useSearchParams().get('type') === 'COMMUNICATION' ? 'COMMUNICATION' : 'SOUTIEN';
    const [showNewPayment, setShowNewPayment] = useState(false);
    const [tab, setTab] = useState<'overview' | 'history'>('overview');

    return (
        <div className="p-6 phone:p-0 space-y-6">
            <NewPaymentModal open={showNewPayment} onClose={() => setShowNewPayment(false)} department={department} />

            <div className="flex items-center justify-between phone:flex-wrap phone:gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">{department === 'COMMUNICATION' ? 'Mensualités Communication (langues)' : 'Mensualités Soutien Scolaire'}</h1>
                    <p className="text-gray-500 mt-1">{department === 'COMMUNICATION' ? 'Suivi des paiements mensuels par langue' : 'Suivi des paiements mensuels par matière'}</p>
                </div>
                <button
                    onClick={() => setShowNewPayment(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700"
                >
                    <Plus size={18} /> Nouveau Paiement
                </button>
            </div>

            <div className="flex gap-2 border-b border-gray-200">
                <button
                    onClick={() => setTab('overview')}
                    className={`px-4 py-2 font-medium border-b-2 -mb-px ${
                        tab === 'overview' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500'
                    }`}
                >
                    Vue par Groupe
                </button>
                <button
                    onClick={() => setTab('history')}
                    className={`px-4 py-2 font-medium border-b-2 -mb-px ${
                        tab === 'history' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500'
                    }`}
                >
                    Historique
                </button>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 phone:p-4">
                {tab === 'overview' ? <GroupTuitionTab key={department} department={department} /> : <PaymentHistoryTab key={department} department={department} />}
            </div>
        </div>
    );
}
