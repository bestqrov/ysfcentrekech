'use client';

import { RefObject } from 'react';

// Camera preview with a viewfinder: the area outside the square is dimmed, the
// corners show where to hold the QR code, and the frame turns green / orange / red for a
// moment after a card is read.
export default function QrCameraView({ videoRef, flash, message, className = '' }: {
    videoRef: RefObject<HTMLVideoElement>;
    flash?: 'ok' | 'warn' | 'error' | null;
    message?: string; // shown under the frame while flashing
    className?: string;
}) {
    const color = flash === 'ok' ? '#22c55e' : flash === 'warn' ? '#f59e0b' : flash === 'error' ? '#ef4444' : '#ffffff';
    return (
        <div className={`relative w-full aspect-square overflow-hidden rounded-2xl bg-black ${className}`}>
            <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" muted playsInline />

            {/* Viewfinder: 65% square in the centre, everything around it darkened */}
            <div
                className="absolute left-1/2 top-1/2 w-[65%] aspect-square -translate-x-1/2 -translate-y-1/2 rounded-2xl transition-colors"
                style={{ boxShadow: '0 0 0 9999px rgba(0,0,0,0.45)', background: flash ? `${color}22` : 'transparent' }}
            >
                {(['top-0 left-0 border-t-4 border-l-4 rounded-tl-2xl', 'top-0 right-0 border-t-4 border-r-4 rounded-tr-2xl',
                    'bottom-0 left-0 border-b-4 border-l-4 rounded-bl-2xl', 'bottom-0 right-0 border-b-4 border-r-4 rounded-br-2xl'] as const).map(pos => (
                    <span key={pos} className={`absolute w-10 h-10 transition-colors ${pos}`} style={{ borderColor: color }} />
                ))}
                {!flash && <span className="qr-scan-line absolute left-3 right-3 h-0.5 rounded-full bg-orange-400 shadow-[0_0_8px_2px_rgba(251,146,60,0.7)]" />}
            </div>

            <p className="absolute bottom-3 inset-x-2 text-center text-white text-sm font-bold drop-shadow">
                {flash ? (message || (flash === 'ok' ? 'Carte lue ✓' : 'Carte non reconnue')) : 'Placez le QR code dans le cadre'}
            </p>

            <style>{`
                .qr-scan-line { top: 8%; animation: qr-scan 2s ease-in-out infinite alternate; }
                @keyframes qr-scan { from { top: 8%; } to { top: 92%; } }
            `}</style>
        </div>
    );
}
