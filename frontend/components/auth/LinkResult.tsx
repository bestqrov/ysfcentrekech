'use client';

import { useState } from 'react';
import { Check, Copy, MessageCircle } from 'lucide-react';
import { waLink } from '@/lib/whatsapp';
import { SentLink } from '@/lib/services/accounts';

export const SECONDARY = 'h-11 px-4 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50';

// The link just created: already sent by e-mail, or to pass on
export default function LinkResult({ result }: { result: SentLink }) {
    const [copied, setCopied] = useState(false);
    const wa = waLink(result.phone, `Bonjour, voici votre lien ArwaEduc pour choisir un nouveau mot de passe (à ne pas partager) :\n${result.link}`);
    const copy = async () => {
        try { await navigator.clipboard.writeText(result.link); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* the code can be selected by hand */ }
    };
    return (
        <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 space-y-3">
            <p className={`font-semibold ${result.sent ? 'text-green-700' : 'text-gray-900'}`}>
                {result.sent ? `E-mail envoyé à ${result.email}` : 'Lien prêt : envoyez-le vous-même'}
            </p>
            <p className="font-mono text-sm font-bold text-gray-900 bg-white border border-gray-200 rounded-lg px-3 py-2 break-all select-all">{result.code}</p>
            <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={copy} className={SECONDARY}>{copied ? <Check size={17} /> : <Copy size={17} />} {copied ? 'Copié' : 'Copier le lien'}</button>
                {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className={`${SECONDARY} !text-green-700`}><MessageCircle size={17} /> WhatsApp</a>}
            </div>
            <p className="text-xs text-gray-600">Valable 24 heures, une seule fois. Un nouveau lien annule celui-ci.</p>
        </div>
    );
}
