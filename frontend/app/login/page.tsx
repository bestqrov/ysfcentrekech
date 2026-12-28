'use client';
import React, { useState, useEffect } from 'react';
import Input from '../../components/Input';
import Button from '../../components/Button';
import useAuthStore from '../../store/useAuthStore';
import { useRouter } from 'next/navigation';
import { useSchoolProfile } from '@/hooks/useSchoolProfile';
import { homeFor } from '@/lib/homeFor';
import { X } from 'lucide-react';
import { PLATFORM_EMAIL, PLATFORM_NAME, copyrightLine } from '@/lib/platform';

export default function LoginPage() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const router = useRouter();
    const login = useAuthStore(state => state.login);
    const { profile, loading } = useSchoolProfile();

    // Already logged in: straight to the dashboard
    const currentUser = useAuthStore(state => state.user);
    const authLoading = useAuthStore(state => state.loading);
    useEffect(() => {
        if (!authLoading && currentUser) router.replace(homeFor(currentUser.role));
    }, [authLoading, currentUser, router]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        const res = await login(email.trim(), password);
        if (!res.success) return setError(res.message || 'Login failed');

        router.push(homeFor(useAuthStore.getState().user?.role));
    };

    return (
        <div className="h-screen flex flex-col lg:flex-row bg-white font-sans text-slate-900 overflow-hidden">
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
            <div className="w-full lg:w-1/2 h-screen flex flex-col px-8 sm:px-16 lg:px-24 py-4 lg:py-8 bg-white relative z-10 border-l border-slate-50 shadow-[-50px_0_100px_-50px_rgba(0,0,0,0.05)] overflow-y-auto custom-scrollbar">
                <div className="max-w-md w-full mx-auto flex flex-col min-h-full shrink-0">

                    {/* Top Section: Banner */}
                    <div className="shrink-0 mb-4 lg:mb-6 animate-in fade-in slide-in-from-top-6 duration-700">
                        <div className="rounded-[2.5rem] overflow-hidden shadow-[0_15px_45px_rgba(0,0,0,0.08)] border-[3px] border-slate-50 transform hover:scale-[1.01] transition-all duration-500">
                            <p className="w-full h-[110px] sm:h-[120px] flex items-center justify-center bg-white text-5xl sm:text-6xl font-black tracking-tight text-slate-900">
                                <span>Arwa<span className="text-indigo-600">Educ</span></span>
                            </p>
                        </div>
                    </div>

                    {/* Middle Section: Header & Form (grows to fill the space, never shrinks: a short
                        window scrolls instead of overlapping) */}
                    <div className="grow shrink-0 flex flex-col justify-center">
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
                            <Input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                                autoComplete="off"
                                className="w-full px-6 py-4 bg-slate-50 border-2 border-slate-100 rounded-[2rem] focus:bg-white focus:border-indigo-500 focus:ring-8 focus:ring-indigo-500/5 transition-all duration-300 placeholder:text-slate-400 font-bold text-lg shadow-sm"
                                placeholder="Adresse e-mail"
                            />

                            <Input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                autoComplete="new-password"
                                className="w-full px-6 py-4 bg-slate-50 border-2 border-slate-100 rounded-[2rem] focus:bg-white focus:border-indigo-500 focus:ring-8 focus:ring-indigo-500/5 transition-all duration-300 placeholder:text-slate-400 font-bold text-lg shadow-sm"
                                placeholder="Mot de passe"
                            />

                            <div className="pt-2">
                                <Button className="w-full py-5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-[2rem] font-black text-xl shadow-lg shadow-indigo-600/25 transform active:scale-[0.97] transition-all duration-300 flex items-center justify-center gap-4 group">
                                    Accéder au portail
                                    <svg className="w-6 h-6 transform group-hover:translate-x-1.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                                    </svg>
                                </Button>
                            </div>
                        </form>

                        <p className="mt-6 text-center text-sm text-slate-500">
                            Nouveau centre ?{' '}
                            <a href="/inscription" className="font-bold text-indigo-600 hover:underline">Créer un compte — essai gratuit 30 jours</a>
                        </p>
                    </div>

                    {/* Bottom Section: Footer/Hint (Stays at bottom) */}
                    <div className="shrink-0 mt-6 pt-4 border-t border-slate-50 flex flex-col items-center gap-4 animate-in fade-in duration-1000 delay-500 text-center">
                        <div className="flex flex-col gap-2 text-slate-400 font-medium text-xs">
                            <div className="flex items-center justify-center gap-2">
                                <span>📧 Email :</span>
                                <a href={`mailto:${PLATFORM_EMAIL}`} className="text-indigo-600 hover:underline font-bold">{PLATFORM_EMAIL}</a>
                            </div>
                            <div className="flex items-center justify-center gap-2">
                                <span>📱 Gsm / WhatsApp :</span>
                                <a href="https://wa.me/212608183886" target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline font-bold">+212 608183886</a>
                            </div>
                        </div>
                        <p className="text-[11px] text-slate-300">{copyrightLine()} · Propulsé par <b className="text-slate-400">{PLATFORM_NAME}</b></p>
                    </div>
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
