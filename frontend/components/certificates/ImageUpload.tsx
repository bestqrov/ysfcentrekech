'use client';

import { useState } from 'react';
import { ImagePlus, Loader2 } from 'lucide-react';
import { CertificateImage, imagesService, readImage } from '@/lib/certificateImages';

// Name + file. Used in the Images tab and in the windows where certificates are prepared
export default function ImageUpload({ id, onAdded }: { id: string; onAdded: (image: CertificateImage) => void }) {
    const [name, setName] = useState('');
    const [data, setData] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const choose = async (file?: File) => {
        if (!file) return;
        setError('');
        try {
            setData(await readImage(file));
            setName(n => n || file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim().slice(0, 40));
        } catch (e: any) { setData(''); setError(e.message); }
    };
    const add = async () => {
        if (!name.trim()) { setError('Donnez un nom à cette image'); return; }
        setBusy(true);
        setError('');
        try {
            const image = await imagesService.add(name, data);
            setName('');
            setData('');
            onAdded(image);
        } catch (e: any) { setError(e?.response?.data?.message || "Échec de l'envoi"); } finally { setBusy(false); }
    };

    return (
        <div>
            <div className="flex flex-wrap items-center gap-3">
                <label htmlFor={`${id}-file`} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer focus-within:ring-2 focus-within:ring-blue-600">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {data ? <img src={data} alt="" className="h-8 w-8 object-contain" /> : <ImagePlus size={18} />} {data ? "Changer l'image" : 'Ajouter une image'}
                    <input id={`${id}-file`} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" onChange={e => { choose(e.target.files?.[0]); e.target.value = ''; }} />
                </label>
                {data && (
                    <>
                        <input aria-label="Nom de l'image" placeholder="Nom, par exemple Deutsch" value={name} maxLength={40} onChange={e => setName(e.target.value)} className="flex-1 min-w-[140px] px-3 py-2 border border-gray-300 rounded-lg bg-white text-sm" />
                        <button type="button" onClick={add} disabled={busy} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60">{busy && <Loader2 size={16} className="animate-spin" />} Enregistrer l&apos;image</button>
                    </>
                )}
            </div>
            {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
        </div>
    );
}
