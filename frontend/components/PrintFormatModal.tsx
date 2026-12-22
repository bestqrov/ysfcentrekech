'use client';

import { FileText, Receipt, X } from 'lucide-react';
import type { SoutienPrintFormat } from '@/lib/printSoutienReceipt';

interface Props {
    open: boolean;
    onClose: () => void;
    onPick: (format: SoutienPrintFormat) => void;
}

export default function PrintFormatModal({ open, onClose, onPick }: Props) {
    if (!open) return null;
    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[70] p-4" onClick={onClose}>
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-5" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold text-gray-900">Format d&apos;impression</h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <button
                        onClick={() => onPick('a5')}
                        className="flex flex-col items-center gap-2 p-4 border-2 border-gray-200 rounded-lg hover:border-green-500 hover:bg-green-50 transition-colors"
                    >
                        <FileText size={28} className="text-green-600" />
                        <span className="font-semibold text-sm">Reçu A5</span>
                        <span className="text-xs text-gray-500">Design complet</span>
                    </button>
                    <button
                        onClick={() => onPick('thermal')}
                        className="flex flex-col items-center gap-2 p-4 border-2 border-gray-200 rounded-lg hover:border-green-500 hover:bg-green-50 transition-colors"
                    >
                        <Receipt size={28} className="text-green-600" />
                        <span className="font-semibold text-sm">Thermique</span>
                        <span className="text-xs text-gray-500">Ticket 80mm</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
