import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import ThemeApplier from '@/components/ThemeApplier';
import { EARLY_THEME_SCRIPT } from '@/lib/theme';
import { PLATFORM_NAME } from '@/lib/platform';

// Fonts offered in Paramètres › Thème. The files are in app/fonts (latin and
// arabic subsets from Google Fonts, OFL licence), so the build needs no network
// and users' browsers never call Google. The browser only loads the font in use.
// (next/font needs literal options: no shared object / spread)
const inter = localFont({ src: './fonts/inter-latin-400-800.woff2', weight: '400 800', display: 'swap', preload: false, variable: '--font-inter' });
const poppins = localFont({
    src: [
        { path: './fonts/poppins-latin-400.woff2', weight: '400' },
        { path: './fonts/poppins-latin-500.woff2', weight: '500' },
        { path: './fonts/poppins-latin-600.woff2', weight: '600' },
        { path: './fonts/poppins-latin-700.woff2', weight: '700' },
        { path: './fonts/poppins-latin-800.woff2', weight: '800' },
    ],
    display: 'swap', preload: false, variable: '--font-poppins',
});
const montserrat = localFont({ src: './fonts/montserrat-latin-400-800.woff2', weight: '400 800', display: 'swap', preload: false, variable: '--font-montserrat' });
const nunito = localFont({ src: './fonts/nunito-latin-400-800.woff2', weight: '400 800', display: 'swap', preload: false, variable: '--font-nunito' });
const roboto = localFont({ src: './fonts/roboto-latin-400-900.woff2', weight: '400 900', display: 'swap', preload: false, variable: '--font-roboto' });
// Arabic fonts: latin and arabic glyphs are separate files, used as a stack
// (var(--font-cairo), var(--font-cairo-ar)) so each character finds its file;
// no Arial fallback on the latin half, it would catch the arabic letters first
const cairo = localFont({ src: './fonts/cairo-latin-400-800.woff2', weight: '400 800', display: 'swap', preload: false, adjustFontFallback: false, variable: '--font-cairo' });
const cairoAr = localFont({ src: './fonts/cairo-arabic-400-800.woff2', weight: '400 800', display: 'swap', preload: false, variable: '--font-cairo-ar' });
const tajawal = localFont({
    src: [
        { path: './fonts/tajawal-latin-400.woff2', weight: '400' },
        { path: './fonts/tajawal-latin-500.woff2', weight: '500' },
        { path: './fonts/tajawal-latin-700.woff2', weight: '700' },
        { path: './fonts/tajawal-latin-800.woff2', weight: '800' },
    ],
    display: 'swap', preload: false, adjustFontFallback: false, variable: '--font-tajawal',
});
const tajawalAr = localFont({
    src: [
        { path: './fonts/tajawal-arabic-400.woff2', weight: '400' },
        { path: './fonts/tajawal-arabic-500.woff2', weight: '500' },
        { path: './fonts/tajawal-arabic-700.woff2', weight: '700' },
        { path: './fonts/tajawal-arabic-800.woff2', weight: '800' },
    ],
    display: 'swap', preload: false, variable: '--font-tajawal-ar',
});
const fontVariables = [inter, poppins, montserrat, nunito, roboto, cairo, cairoAr, tajawal, tajawalAr].map(f => f.variable).join(' ');

export const metadata: Metadata = {
    title: PLATFORM_NAME,
    description: 'ArwaEduc : inscriptions, mensualités, cartes QR, présence, espace professeurs et parents.',
    // Installable on phones (home screen, no browser bar)
    manifest: '/manifest.webmanifest',
    icons: { apple: '/assets/icons/apple-touch-icon.png' },
    appleWebApp: { capable: true, title: PLATFORM_NAME, statusBarStyle: 'default' },
    formatDetection: { telephone: false },
};

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover', // the bars handle the notch themselves (env(safe-area-inset-*))
    themeColor: '#ffffff',
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="fr" className={fontVariables} suppressHydrationWarning>
            <head>
                {/* Saved colours / font applied before the first paint */}
                <script dangerouslySetInnerHTML={{ __html: EARLY_THEME_SCRIPT }} />
            </head>
            <body className="font-sans">
                <ThemeApplier />
                {children}
            </body>
        </html>
    );
}
