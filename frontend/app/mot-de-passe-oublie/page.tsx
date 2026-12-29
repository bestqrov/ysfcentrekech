import Link from 'next/link';
import { Mail, MessageCircle } from 'lucide-react';
import AuthCard from '@/components/auth/AuthCard';
import { PLATFORM_EMAIL, PLATFORM_WHATSAPP } from '@/lib/platform';

const MESSAGE = "Bonjour, je n'arrive plus à me connecter à ArwaEduc (e-mail ou mot de passe oublié).\nNom du centre : \nMon nom : ";
const text = encodeURIComponent(MESSAGE);
const row = 'flex items-center gap-4 p-4 rounded-2xl border border-slate-200 hover:border-indigo-300 active:bg-slate-50';

// Recovery goes through us: we check who asks, then send the link to choose a new password
export default function ForgotPage() {
    return (
        <AuthCard title="E-mail ou mot de passe oublié">
            <p className="mb-5 text-center text-slate-600">Contactez-nous. Après vérification, nous vous envoyons un lien pour retrouver votre accès.</p>
            <div className="space-y-3">
                <a href={`https://wa.me/${PLATFORM_WHATSAPP.replace(/\D/g, '')}?text=${text}`} target="_blank" rel="noopener noreferrer" className={row}>
                    <span className="w-12 h-12 shrink-0 rounded-full bg-green-100 text-green-700 flex items-center justify-center"><MessageCircle size={23} aria-hidden /></span>
                    <span><b className="block">WhatsApp</b><span className="text-sm text-slate-600">{PLATFORM_WHATSAPP}</span></span>
                </a>
                <a href={`mailto:${PLATFORM_EMAIL}?subject=${encodeURIComponent('Accès ArwaEduc oublié')}&body=${text}`} className={row}>
                    <span className="w-12 h-12 shrink-0 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center"><Mail size={23} aria-hidden /></span>
                    <span className="min-w-0"><b className="block">E-mail</b><span className="text-sm text-slate-600 break-all">{PLATFORM_EMAIL}</span></span>
                </a>
            </div>
            <Link href="/login" className="block mt-6 text-center text-sm font-semibold text-indigo-600 py-2">Retour à la connexion</Link>
        </AuthCard>
    );
}
