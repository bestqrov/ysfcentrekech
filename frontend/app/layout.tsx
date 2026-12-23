import type { Metadata } from 'next';
import { Inter, Poppins, Montserrat, Nunito, Roboto, Cairo, Tajawal } from 'next/font/google';
import './globals.css';
import ThemeApplier from '@/components/ThemeApplier';
import { EARLY_THEME_SCRIPT } from '@/lib/theme';

// Fonts offered in Paramètres › Thème. next/font downloads them at build time and
// serves them from our own server; the browser only loads the one in use.
// (next/font needs literal options: no shared object / spread)
const inter = Inter({ display: 'swap', preload: false, subsets: ['latin'], variable: '--font-inter' });
const poppins = Poppins({ display: 'swap', preload: false, subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-poppins' });
const montserrat = Montserrat({ display: 'swap', preload: false, subsets: ['latin'], variable: '--font-montserrat' });
const nunito = Nunito({ display: 'swap', preload: false, subsets: ['latin'], variable: '--font-nunito' });
const roboto = Roboto({ display: 'swap', preload: false, subsets: ['latin'], weight: ['400', '500', '700', '900'], variable: '--font-roboto' });
const cairo = Cairo({ display: 'swap', preload: false, subsets: ['arabic', 'latin'], variable: '--font-cairo' });
const tajawal = Tajawal({ display: 'swap', preload: false, subsets: ['arabic', 'latin'], weight: ['400', '500', '700', '800'], variable: '--font-tajawal' });
const fontVariables = [inter, poppins, montserrat, nunito, roboto, cairo, tajawal].map(f => f.variable).join(' ');

export const metadata: Metadata = {
    title: 'YouMed',
    description: 'Système de gestion scolaire',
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
