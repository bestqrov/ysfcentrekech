'use client';

import { useEffect, useRef, useState } from 'react';
import { buildCertificatesHtml, CertificateContent } from '@/lib/certificates';
import { fitStyledTexts } from '@/lib/certificateStyles';

const WIDTH = 1122.5, HEIGHT = 793; // A4 landscape in CSS pixels

// The real printed page, scaled to the space available
export default function CertificatePreview({ content, logo }: { content: CertificateContent; logo?: string | null }) {
    const box = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(0);
    const [html, setHtml] = useState('');
    const key = JSON.stringify(content);

    useEffect(() => {
        const el = box.current;
        if (!el) return;
        const observer = new ResizeObserver(() => setScale(el.clientWidth / WIDTH));
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    useEffect(() => {
        let current = true;
        // Short pause so typing a name does not redraw at every letter
        const timer = setTimeout(() => buildCertificatesHtml([JSON.parse(key)], logo).then(h => { if (current) setHtml(h); }), 200);
        return () => { current = false; clearTimeout(timer); };
    }, [key, logo]);

    return (
        <div ref={box} className="w-full overflow-hidden rounded-lg border border-gray-200 bg-white" style={{ height: scale ? HEIGHT * scale : undefined, aspectRatio: '297 / 210' }}>
            <iframe title="Aperçu de l'attestation" srcDoc={html} scrolling="no" tabIndex={-1}
                onLoad={e => { const doc = e.currentTarget.contentDocument; doc?.fonts.ready.then(() => { if (doc.defaultView) fitStyledTexts(doc); }); }} className="border-0 pointer-events-none origin-top-left"
                style={{ width: WIDTH, height: HEIGHT, transform: `scale(${scale || 0.5})` }} />
        </div>
    );
}
