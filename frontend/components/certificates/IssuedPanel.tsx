import { CheckCircle2, Printer } from 'lucide-react';
import { Certificate, printCertificates } from '@/lib/certificates';

// Shown once the certificates are recorded
export default function IssuedPanel({ issued, logo, onClose }: { issued: Certificate[]; logo?: string | null; onClose: () => void }) {
    return (
        <div className="p-10 phone:p-6 text-center">
            <CheckCircle2 size={44} className="mx-auto text-green-600" />
            <p className="mt-3 text-lg font-bold text-gray-900">{issued.length === 1 ? 'Attestation enregistrée' : `${issued.length} attestations enregistrées`}</p>
            <p className="text-gray-600">{issued[0].number}{issued.length > 1 && ` à ${issued[issued.length - 1].number}`}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button onClick={onClose} className="px-5 py-2.5 rounded-lg border border-gray-300 font-semibold text-gray-700 hover:bg-gray-50">Fermer</button>
                <button onClick={() => printCertificates(issued, logo)} className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"><Printer size={18} /> Imprimer</button>
            </div>
        </div>
    );
}
