'use client';

import { copyrightLine } from '@/lib/platform';

// Discreet copyright line at the bottom of every space
export default function PlatformFooter({ className = '' }: { className?: string }) {
    return (
        <footer className={`py-5 text-center text-xs text-gray-400 dark:text-gray-500 ${className}`}>
            {copyrightLine()}
        </footer>
    );
}
