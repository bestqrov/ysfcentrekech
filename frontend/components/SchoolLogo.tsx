import { DEFAULT_LOGO_PATH } from '@/lib/branding';

// Logo of the school on a white tile, the same in every space. className gives the size
export default function SchoolLogo({ src, name, className = 'w-14 h-14' }: { src?: string | null; name?: string; className?: string }) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src || DEFAULT_LOGO_PATH} alt={name ? `Logo ${name}` : ''} className={`shrink-0 rounded-xl object-contain bg-white border border-gray-100 shadow-sm p-1 ${className}`} />;
}
