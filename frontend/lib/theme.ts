// Appearance chosen in Paramètres › Thème (saved per centre on the server).
//
// The whole app uses Tailwind's blue / indigo / primary classes; tailwind.config.js
// maps those palettes to CSS variables (--c-blue-500 = "r g b"), so recolouring
// the app is just a matter of setting these variables. Same for the side menu
// (--sb-*) and the font (--app-font).

export interface AppTheme {
    primary: string | null; // main colour, #rrggbb — null = original blue
    sidebar: string | null; // menu background, #rrggbb — null = original slate
    font: string | null;    // key of FONTS — null = system font
}

export const DEFAULT_THEME: AppTheme = { primary: null, sidebar: null, font: null };

export const PRIMARY_PRESETS = [
    { name: 'Bleu', hex: '#2563eb' }, { name: 'Indigo', hex: '#4f46e5' }, { name: 'Violet', hex: '#7c3aed' },
    { name: 'Émeraude', hex: '#059669' }, { name: 'Sarcelle', hex: '#0d9488' }, { name: 'Orange', hex: '#ea580c' },
    { name: 'Rose', hex: '#db2777' }, { name: 'Rouge', hex: '#dc2626' }, { name: 'Ardoise', hex: '#475569' },
];

export const SIDEBAR_PRESETS = [
    { name: 'Ardoise', hex: '#1e293b' }, { name: 'Nuit', hex: '#0f172a' }, { name: 'Marine', hex: '#1e3a8a' },
    { name: 'Indigo', hex: '#312e81' }, { name: 'Forêt', hex: '#064e3b' }, { name: 'Bordeaux', hex: '#7f1d1d' },
    { name: 'Noir', hex: '#111111' }, { name: 'Blanc', hex: '#ffffff' }, { name: 'Gris clair', hex: '#f1f5f9' },
];

// Font files live in app/fonts and are bundled by next/font/local (no network at
// build time, no request to Google from browsers). Each one exposes a CSS
// variable set in app/layout.tsx.
export const FONTS: { key: string; name: string; css: string }[] = [
    { key: 'system', name: 'Système (par défaut)', css: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif' },
    { key: 'inter', name: 'Inter', css: 'var(--font-inter), sans-serif' },
    { key: 'poppins', name: 'Poppins', css: 'var(--font-poppins), sans-serif' },
    { key: 'montserrat', name: 'Montserrat', css: 'var(--font-montserrat), sans-serif' },
    { key: 'nunito', name: 'Nunito', css: 'var(--font-nunito), sans-serif' },
    { key: 'roboto', name: 'Roboto', css: 'var(--font-roboto), sans-serif' },
    { key: 'cairo', name: 'Cairo (arabe + latin)', css: 'var(--font-cairo), var(--font-cairo-ar), sans-serif' },
    { key: 'tajawal', name: 'Tajawal (arabe + latin)', css: 'var(--font-tajawal), var(--font-tajawal-ar), sans-serif' },
];

// ---- colour maths ----
type RGB = [number, number, number];
const hexToRgb = (hex: string): RGB => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as RGB;
const channels = (c: RGB) => c.join(' ');
const luminance = ([r, g, b]: RGB) => {
    const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
export const isLightColor = (hex: string) => luminance(hexToRgb(hex)) > 0.45;

// Shade scale like Tailwind's: the chosen colour is the 600 shade
const WHITE: RGB = [255, 255, 255];
const BLACK: RGB = [10, 10, 20];
const SHADES: Record<number, [RGB | null, number]> = {
    50: [WHITE, 0.94], 100: [WHITE, 0.86], 200: [WHITE, 0.72], 300: [WHITE, 0.52], 400: [WHITE, 0.28],
    500: [WHITE, 0.1], 600: [null, 0], 700: [BLACK, 0.16], 800: [BLACK, 0.32], 900: [BLACK, 0.46], 950: [BLACK, 0.62],
};
const scale = (hex: string) => {
    const base = hexToRgb(hex);
    return Object.fromEntries(Object.entries(SHADES).map(([k, [to, t]]) => [k, channels(to ? mix(base, to, t) : base)]));
};

// CSS variables for a theme ({} = original look, the defaults in globals.css apply)
export const themeVariables = (theme: AppTheme | null | undefined): Record<string, string> => {
    const vars: Record<string, string> = {};
    if (theme?.primary) {
        const s = scale(theme.primary);
        // indigo = a slightly deeper version, so blue→indigo gradients keep some depth
        const deeper = '#' + mix(hexToRgb(theme.primary), BLACK, 0.18).map(v => v.toString(16).padStart(2, '0')).join('');
        const d = scale(deeper);
        for (const k of Object.keys(s)) {
            vars[`--c-blue-${k}`] = s[k];
            vars[`--c-primary-${k}`] = s[k];
            vars[`--c-indigo-${k}`] = d[k];
        }
    }
    if (theme?.sidebar) {
        const base = hexToRgb(theme.sidebar);
        const light = isLightColor(theme.sidebar);
        vars['--sb-bg'] = theme.sidebar;
        vars['--sb-bg-2'] = `rgb(${channels(light ? mix(base, BLACK, 0.04) : mix(base, WHITE, 0.1))})`;
        vars['--sb-tone'] = light ? 'light' : 'dark';
    }
    const font = FONTS.find(f => f.key === theme?.font);
    if (font && font.key !== 'system') vars['--app-font'] = font.css;
    return vars;
};

const VARS_KEY = 'app-theme-vars';
let applied: string[] = [];

// Apply to the page and remember it, so the next page load starts with the
// right colours (see the inline script in app/layout.tsx)
export const applyTheme = (theme: AppTheme | null | undefined) => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    applied.forEach(k => root.style.removeProperty(k));
    const vars = themeVariables(theme);
    Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
    applied = Object.keys(vars);
    root.classList.toggle('sidebar-light', vars['--sb-tone'] === 'light');
    root.classList.toggle('sidebar-custom', vars['--sb-tone'] === 'dark');
    try { localStorage.setItem(VARS_KEY, JSON.stringify(vars)); } catch { /* private mode */ }
};

// Runs before the page is drawn (no flash of the default colours)
export const EARLY_THEME_SCRIPT = `try{var v=JSON.parse(localStorage.getItem('${VARS_KEY}')||'{}'),r=document.documentElement;for(var k in v)r.style.setProperty(k,v[k]);if(v['--sb-tone']==='light')r.classList.add('sidebar-light');if(v['--sb-tone']==='dark')r.classList.add('sidebar-custom');if(localStorage.getItem('app-theme')==='dark')r.classList.add('dark')}catch(e){}`;
