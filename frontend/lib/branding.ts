// Default YouMed logo, used whenever no logo has been uploaded in Paramètres.
// Kept relative so the pre-rendered page and the browser render the same markup.
export const DEFAULT_LOGO_PATH = '/assets/youmed-logo.jpg';

export const getDefaultLogo = (): string => DEFAULT_LOGO_PATH;

// Print windows (window.open('')) have no base URL: turn "/assets/..." into an absolute URL.
export const absoluteAssetUrl = (src?: string | null): string | null => {
    if (!src) return null;
    if (src.startsWith('/') && typeof window !== 'undefined') return `${window.location.origin}${src}`;
    return src;
};
