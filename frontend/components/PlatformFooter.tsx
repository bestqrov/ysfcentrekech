'use client';

import { PLATFORM_NAME, PLATFORM_TAGLINE, copyrightLine } from '@/lib/platform';

// Discreet copyright line at the bottom of every space
export default function PlatformFooter({ className = '' }: { className?: string }) {
    return (
        <footer className={`py-5 text-center text-xs text-gray-400 dark:text-gray-500 ${className}`}>
            <span>{copyrightLine()}</span>
            <span className="mx-1.5">·</span>
            <span><b className="font-semibold text-gray-500 dark:text-gray-400">{PLATFORM_NAME}</b> — {PLATFORM_TAGLINE}</span>
        </footer>
    );
}
