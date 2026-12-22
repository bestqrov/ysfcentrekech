// Default YouMed logo, used whenever no logo has been uploaded in Paramètres.
export const DEFAULT_LOGO_PATH = '/assets/youmed-logo.jpg';

// Absolute URL so the logo also loads inside print windows (window.open('')).
export const getDefaultLogo = (): string =>
    typeof window !== 'undefined' ? `${window.location.origin}${DEFAULT_LOGO_PATH}` : DEFAULT_LOGO_PATH;
