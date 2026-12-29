import type { Metadata } from 'next';

// Parents add their own link (?t=…) to the home screen: without the app manifest,
// whose start page is the login, the phone keeps this exact address.
export const metadata: Metadata = { manifest: null };

export default function ProfilLayout({ children }: { children: React.ReactNode }) {
    return children;
}
