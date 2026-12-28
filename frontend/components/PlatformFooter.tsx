'use client';

import { Mail } from 'lucide-react';
import { copyrightLine, PLATFORM_EMAIL } from '@/lib/platform';

// Band at the bottom of every space, always visible: outside the part that scrolls
export default function PlatformFooter({ className = '' }: { className?: string }) {
    return (
        <footer className={`no-print shrink-0 flex flex-wrap items-center justify-center sm:justify-between gap-x-4 px-8 phone:px-3 py-2.5 phone:py-2 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs phone:text-[11px] text-gray-600 dark:text-gray-300 ${className}`}>
            <span>{copyrightLine()}</span>
            <a href={`mailto:${PLATFORM_EMAIL}`} className="inline-flex items-center gap-1.5 font-semibold hover:underline"><Mail size={13} aria-hidden /> {PLATFORM_EMAIL}</a>
        </footer>
    );
}
