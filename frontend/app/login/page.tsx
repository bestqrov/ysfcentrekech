'use client';
import React, { useState, useEffect } from 'react';
import Input from '../../components/Input';
import Button from '../../components/Button';
import useAuthStore from '../../store/useAuthStore';
import { useRouter } from 'next/navigation';
import { fetchSchoolProfile, useSchoolProfile } from '@/hooks/useSchoolProfile';
import { homeFor } from '@/lib/homeFor';
import { Eye, EyeOff, Lock, Mail, MessageCircle, X } from 'lucide-react';
import { PLATFORM_EMAIL, PLATFORM_NAME, PLATFORM_WHATSAPP, copyrightLine } from '@/lib/platform';

const HELP = 'min-w-0 flex flex-col items-center gap-1 px-1.5 py-3 rounded-2xl border border-slate-200 text-center hover:border-indigo-300 active:bg-slate-50 transition-colors';

export default function LoginPage() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const router = useRouter();
    const login = useAuthStore(state => state.login);
    const { profile } = useSchoolProfile();

    // Already logged in: straight to the dashboard
    const currentUser = useAuthStore(state => state.user);
    const authLoading = useAuthStore(state => state.loading);
    useEffect(() => {
        if (!authLoading && currentUser) router.replace(homeFor(currentUser.role));
    }, [authLoading, currentUser, router]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSending(true);
        const res = await login(email.trim(), password);
        setSending(false);
        if (!res.success) return setError(res.message || 'Connexion impossible');

        // Before login only the name and logo are sent: load the address, phone… for the receipts
        fetchSchoolProfile(true);
        router.push(homeFor(useAuthStore.getState().user?.role));
    };

    return (
        <div className="app-shell flex flex-col lg:flex-row bg-white font-sans text-slate-900 overflow-hidden">
            {/* Left Column: Branded Visual Section (Fixed height/width) */}
            <div className="hidden lg:flex lg:w-1/2 h-full relative bg-slate-900 items-center justify-center p-12 overflow-hidden group shrink-0">
                {/* Background Banner with deep overlay */}
                <div className="absolute inset-0 z-0">
                    <div className="absolute inset-0 bg-gradient-to-tr from-indigo-950 via-slate-900/95 to-slate-900/90"></div>
                </div>

                {/* Animated Branding Elements */}
                <div className="relative z-10 text-center max-w-lg px-8 animate-in fade-in zoom-in duration-1000 ease-out">
                    <div className="flex justify-center mb-8">
                        <div className="p-6 bg-white rounded-[40px] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.5)] transform hover:rotate-1 transition-transform duration-500">
                            <img src="/assets/youmed-logo.jpg" alt="YouMed Académie Privée" className="w-64 h-auto" />
                        </div>
                    </div>
                    <div className="h-1.5 w-24 bg-indigo-500 rounded-full mx-auto mb-8 shadow-[0_0_20px_rgba(99,102,241,0.6)]"></div>
                    <p className="text-3xl font-black tracking-tight text-white mb-3">Arwa<span className="text-indigo-400">Educ</span></p>
                    <p className="text-indigo-100/60 text-xl font-medium leading-relaxed">
                        La plateforme tout-en-un pour piloter votre établissement avec précision et élégance.
                    </p>
                </div>

                {/* Decorative Bottom Credits */}
                <div className="absolute bottom-8 left-0 right-0 flex justify-center items-center text-white/20 text-[10px] font-black tracking-[0.4em] uppercase font-mono">
                    <div className="flex items-center gap-4">
                        <div className="w-8 h-[1px] bg-white/20"></div>
                        <span>{copyrightLine()}</span>
                        <div className="w-8 h-[1px] bg-white/20"></div>
                    </div>
                </div>
            </div>

            {/* Right Column: Login Form Container */}
            <div className="safe-top w-full lg:w-1/2 h-full flex flex-col px-6 sm:px-16 lg:px-24 py-4 lg:py-8 bg-white relative z-10 border-l border-slate-50 shadow-[-50px_0_100px_-50px_rgba(0,0,0,0.05)] overflow-y-auto custom-scrollbar">
                <div className="max-w-md w-full mx-auto flex flex-col min-h-full shrink-0">

                    {/* Top Section: the app's logo, then the centre's name */}
                    <div className="shrink-0 pt-4 lg:pt-0 max-lg:mt-auto text-center">
                        <img src="/assets/arwaeduc-logo.webp" alt={PLATFORM_NAME} width={800} height={431} className="mx-auto w-56 sm:w-64 h-auto" />
                        <p className="mt-3 text-base font-bold text-slate-600">{profile.schoolName}</p>
                    </div>

                    {/* Middle Section: Header & Form (grows to fill the space, never shrinks: a short
                        window scrolls instead of overlapping) */}
                    <div className="lg:grow shrink-0 flex flex-col justify-center max-lg:pt-6">
                        {/* Welcome Header */}
                        <div className="mt-2 mb-5 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-150">
                            <h1 className="text-2xl sm:text-3xl text-center font-black tracking-tight text-slate-900 leading-tight">
                                Espace <span className="text-indigo-600">Connexion</span>
                            </h1>
                        </div>

                        {/* Error Notification */}
                        {error && (
                            <div className="mb-6 p-4 bg-red-50 text-red-700 text-sm rounded-3xl border-2 border-red-100 flex items-center gap-4 animate-shake shadow-sm">
                                <div className="p-2 bg-red-100 rounded-2xl">
                                    <X size={18} className="text-red-700" />
                                </div>
                                <span className="font-extrabold">{error}</span>
                            </div>
                        )}

                        {/* Credentials Input Form */}
                        <form onSubmit={handleSubmit} className="space-y-4 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-300">
                            <div className="relative">
                                <Mail size={20} aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 text-indigo-600 pointer-events-none" />
                                <Input
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                    autoComplete="off"
                                    aria-label="Adresse e-mail"
                                    className="w-full !pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-colors placeholder:text-slate-500 text-base"
                                    placeholder="Adresse e-mail"
                                />
                            </div>

                            <div className="relative">
                                <Lock size={20} aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 text-indigo-600 pointer-events-none" />
                                <Input
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                    autoComplete="new-password"
                                    autoCapitalize="none"
                                    aria-label="Mot de passe"
                                    className="w-full !pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-colors placeholder:text-slate-500 text-base !pr-14"
                                    placeholder="Mot de passe"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(v => !v)}
                                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                                    className="absolute right-1 inset-y-0 w-12 flex items-center justify-center text-slate-500 hover:text-slate-800"
                                >
                                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                                </button>
                            </div>

                            <Button isLoading={sending} className="w-full py-4 !bg-indigo-600 hover:!bg-indigo-700 !text-base !font-bold !rounded-xl">
                                Se connecter
                            </Button>
                            <a href="/mot-de-passe-oublie" className="block text-center text-sm font-semibold text-indigo-600 py-1 hover:underline">E-mail ou mot de passe oublié ?</a>
                        </form>
                    </div>

                    {/* Help: right under the form on phones, at the bottom on large screens */}
                    <div className="shrink-0 mt-8 lg:mt-6">
                        <div className="flex items-center gap-3 text-sm font-semibold text-slate-500">
                            <span className="flex-1 h-px bg-slate-200" /> Besoin d&apos;aide ? <span className="flex-1 h-px bg-slate-200" />
                        </div>
                        <div className="mt-4 grid grid-cols-2 gap-3">
                            <a href={`https://wa.me/${PLATFORM_WHATSAPP.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className={HELP}>
                                <span className="w-11 h-11 rounded-full bg-green-100 text-green-700 flex items-center justify-center"><MessageCircle size={21} aria-hidden /></span>
                                <span className="font-bold text-sm text-slate-800">WhatsApp</span>
                                <span className="text-xs text-slate-500">{PLATFORM_WHATSAPP}</span>
                            </a>
                            <a href={`mailto:${PLATFORM_EMAIL}`} className={HELP}>
                                <span className="w-11 h-11 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center"><Mail size={21} aria-hidden /></span>
                                <span className="font-bold text-sm text-slate-800">E-mail</span>
                                <span className="text-xs text-slate-500 max-w-full">{PLATFORM_EMAIL.split('@')[0]}@<wbr />{PLATFORM_EMAIL.split('@')[1]}</span>
                            </a>
                        </div>
                    </div>

                    <p className="shrink-0 max-lg:mt-auto pt-6 pb-2 text-center text-[11px] text-slate-500">{copyrightLine()}</p>
                </div>
            </div>

            <style jsx>{`
                .drop-shadow-glow {
                    filter: drop-shadow(0 0 20px rgba(255, 255, 255, 0.3));
                }
                @keyframes shake {
                    0%, 100% { transform: translateX(0); }
                    20%, 60% { transform: translateX(-10px); }
                    40%, 80% { transform: translateX(10px); }
                }
                .animate-shake {
                    animation: shake 0.6s cubic-bezier(.36,.07,.19,.97) both;
                }
                .custom-scrollbar::-webkit-scrollbar {
                    width: 4px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: #e2e8f0;
                    border-radius: 10px;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                    background: #cbd5e1;
                }
            `}</style>
        </div>
    );
}
