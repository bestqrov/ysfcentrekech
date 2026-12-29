'use client';

import type { ElementType } from 'react';

export interface BottomNavItem {
    id: string;
    label: string;
    icon: ElementType;
    active: boolean;
    onClick: () => void;
    main?: boolean; // the raised round button
}

// Bar of buttons at the bottom of phones and tablets (the side menu takes over from lg)
export default function BottomNav({ items, className = '' }: { items: BottomNavItem[]; className?: string }) {
    return (
        <nav aria-label="Navigation principale" className={`bottom-nav no-print lg:hidden shrink-0 z-30 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 ${className}`}>
            <div className="flex max-w-xl mx-auto px-1">
                {items.map(({ id, label, icon: Icon, active, onClick, main }) => (
                    <button
                        key={id}
                        type="button"
                        onClick={onClick}
                        aria-current={active ? 'page' : undefined}
                        className={`relative flex-1 min-w-0 h-16 flex flex-col items-center justify-end gap-1 pb-2 text-[11px] font-semibold active:opacity-60 transition-opacity ${active ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400'}`}
                    >
                        {main ? (
                            <span className="absolute -top-5 w-14 h-14 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-lg ring-4 ring-white dark:ring-gray-800">
                                <Icon size={26} aria-hidden />
                            </span>
                        ) : (
                            <span className={`w-12 h-7 rounded-full flex items-center justify-center ${active ? 'bg-blue-50 dark:bg-blue-500/20' : ''}`}>
                                <Icon size={21} aria-hidden />
                            </span>
                        )}
                        <span className="max-w-full truncate px-0.5">{label}</span>
                    </button>
                ))}
            </div>
        </nav>
    );
}
