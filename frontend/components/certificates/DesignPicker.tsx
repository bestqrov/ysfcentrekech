import { CertificateDesign, DESIGN_IDS, DESIGNS, designThumb } from '@/lib/certificateDesigns';

const THUMBS: Partial<Record<CertificateDesign, string>> = { ...Object.fromEntries(DESIGN_IDS.map(d => [d, designThumb(d)])), SCHOOL: '/assets/certificates/english-test.webp' };

// ownModel: also propose the school's own model, first
export default function DesignPicker({ value, onChange, ownModel }: { value: CertificateDesign; onChange: (d: CertificateDesign) => void; ownModel?: boolean }) {
    const designs: CertificateDesign[] = ownModel ? ['SCHOOL', ...DESIGN_IDS] : DESIGN_IDS;
    return (
        <div role="group" aria-label="Modèle" className={`grid gap-2 ${ownModel ? 'grid-cols-4' : 'grid-cols-3 xl:grid-cols-6'}`}>
            {designs.map(d => (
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
