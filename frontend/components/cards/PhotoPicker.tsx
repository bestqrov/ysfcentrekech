'use client';

import { useRef } from 'react';
import { Camera, Trash2 } from 'lucide-react';

// Resize to a square-ish JPEG (max 400px) so photos stay small in the database
export const resizeImage = (file: File, max = 400): Promise<string> =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = reject;
        reader.onload = () => {
            const img = new Image();
            img.onerror = reject;
            img.onload = () => {
                const scale = Math.min(1, max / Math.max(img.width, img.height));
                const canvas = document.createElement('canvas');
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', 0.85));
            };
            img.src = reader.result as string;
        };
        reader.readAsDataURL(file);
    });

interface Props {
    value?: string | null;
    onChange: (photo: string | null) => void;
    label?: string;
}

export default function PhotoPicker({ value, onChange, label = 'Photo' }: Props) {
    const input = useRef<HTMLInputElement>(null);
    const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (!f) return;
        try { onChange(await resizeImage(f)); } catch { alert("Impossible de lire l'image"); }
    };
    return (
        <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-full bg-gray-100 border-2 border-dashed border-gray-300 overflow-hidden flex items-center justify-center shrink-0">
                {value ? <img src={value} alt="" className="w-full h-full object-cover" /> : <Camera className="text-gray-400" size={26} />}
            </div>
            <div className="space-y-1.5">
                <p className="text-sm font-semibold text-gray-700">{label}</p>
                <div className="flex gap-2">
                    <button type="button" onClick={() => input.current?.click()} className="px-3 py-1.5 text-sm font-semibold rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100">
                        {value ? 'Changer' : 'Ajouter une photo'}
                    </button>
                    {value && (
                        <button type="button" onClick={() => onChange(null)} className="p-1.5 rounded-lg text-red-600 hover:bg-red-50" title="Retirer"><Trash2 size={16} /></button>
                    )}
                </div>
                <p className="text-xs text-gray-400">Fichier ou appareil photo (sur téléphone)</p>
            </div>
            <input ref={input} type="file" accept="image/*" capture="user" className="hidden" onChange={pick} />
        </div>
    );
}
