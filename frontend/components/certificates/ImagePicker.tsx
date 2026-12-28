import { CertificateImage } from '@/lib/certificateImages';
import ImageUpload from './ImageUpload';

interface Props { images: CertificateImage[]; value: string; none: string; onChange: (id: string) => void; onAdded: (image: CertificateImage) => void }

// The picture printed next to the logo
export default function ImagePicker({ images, value, none, onChange, onAdded }: Props) {
    const style = (on: boolean) => `h-20 w-20 flex flex-col items-center justify-center gap-1 rounded-lg border p-1 text-xs font-semibold ${on ? 'border-blue-600 bg-blue-50 text-blue-700 ring-1 ring-blue-600' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`;
    return (
        <div>
            <div role="group" aria-label="Image" className="flex flex-wrap gap-2 mb-2">
                <button type="button" aria-pressed={!value} onClick={() => onChange('')} className={style(!value)}>{none}</button>
                {images.filter(i => !i.archived).map(i => (
                    <button key={i.id} type="button" title={i.name} aria-pressed={value === i.id} onClick={() => onChange(i.id)} className={style(value === i.id)}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={i.data} alt="" className="h-11 w-full object-contain" />
                        <span className="w-full truncate text-center">{i.name}</span>
                    </button>
                ))}
            </div>
            <ImageUpload id="pick" onAdded={onAdded} />
        </div>
    );
}
