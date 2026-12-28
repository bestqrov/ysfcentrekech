'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { CertificateImage, imagesService } from '@/lib/certificateImages';
import ImageUpload from './ImageUpload';

// The Images tab
export default function ImageLibrary({ images, onChanged, onAdded }: { images: CertificateImage[]; onChanged: () => Promise<void>; onAdded: (image: CertificateImage) => void }) {
    const [error, setError] = useState('');
    const shown = images.filter(i => !i.archived);
    const remove = async (i: CertificateImage) => {
        if (!window.confirm(`Supprimer l'image « ${i.name} » ?\n\nLes attestations déjà délivrées la gardent.`)) return;
        setError('');
        try { await imagesService.remove(i.id); await onChanged(); } catch (e: any) { setError(e?.response?.data?.message || 'Échec de la suppression'); }
    };
    return (
        <div className="p-5 phone:p-4 space-y-5">
            <p className="text-sm text-gray-600">Drapeaux, badges ou logos d&apos;une langue ou d&apos;une formation. Vous les choisissez ensuite en préparant une attestation : ils s&apos;impriment à côté du logo. Un PNG à fond transparent donne le meilleur résultat.</p>
            <ImageUpload id="library" onAdded={onAdded} />
            {error && <p role="alert" className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</p>}
            {!shown.length ? <p className="py-10 text-center text-gray-500">Aucune image</p> : (
                <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                    {shown.map(i => (
                        <li key={i.id} className="rounded-lg border border-gray-200 p-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={i.data} alt="" className="h-28 w-full object-contain" />
                            <div className="mt-2 flex items-center justify-between gap-2">
                                <span className="font-semibold text-gray-900 truncate" title={i.name}>{i.name}</span>
                                <button type="button" onClick={() => remove(i)} aria-label={`Supprimer ${i.name}`} className="p-2 rounded-lg text-red-700 hover:bg-red-50"><Trash2 size={16} /></button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
