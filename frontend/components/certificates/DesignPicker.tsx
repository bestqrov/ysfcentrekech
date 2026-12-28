import { CertificateDesign, DESIGN_IDS, DESIGNS, designThumb } from '@/lib/certificateDesigns';

const THUMBS = Object.fromEntries(DESIGN_IDS.map(d => [d, designThumb(d)]));

export default function DesignPicker({ value, onChange }: { value: CertificateDesign; onChange: (d: CertificateDesign) => void }) {
    return (
        <div role="group" aria-label="Modèle" className="grid grid-cols-3 xl:grid-cols-6 gap-2">
            {DESIGN_IDS.map(d => (
                <button key={d} type="button" aria-pressed={value === d} onClick={() => onChange(d)}
                    className={`rounded-lg border p-1 text-xs font-semibold ${value === d ? 'border-blue-600 bg-blue-50 text-blue-700 ring-1 ring-blue-600' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={THUMBS[d]} alt="" className="w-full rounded border border-gray-200" style={{ aspectRatio: '1400 / 990' }} />
                    <span className="block mt-1">{DESIGNS[d].label}</span>
                </button>
            ))}
        </div>
    );
}
