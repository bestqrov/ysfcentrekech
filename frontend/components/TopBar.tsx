'use client';

import { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Sun, Moon, Bell, Timer, Sparkles, BookOpen, ArrowLeft, Search } from 'lucide-react';
import axios from 'axios';
import { useSchoolProfile } from '@/hooks/useSchoolProfile';
import useAuthStore from '@/store/useAuthStore';
import useUiStore from '@/store/useUiStore';
import SchoolLogo from '@/components/SchoolLogo';
import StudentSearchSheet from '@/components/mobile/StudentSearchSheet';
import { hasPermission } from '@/lib/secretaryPermissions';

const SALAWAT_TEXT = 'اللَّهُمَّ صَلِّ عَلَى سَيِّدِنَا مُحَمَّدٍ وَعَلَى آلِ سَيِّدِنَا مُحَمَّدٍ';

const SALAWAT_COLORS = [
    { bg: 'from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20', text: 'text-emerald-700 dark:text-emerald-300', border: 'border-emerald-100/50 dark:border-emerald-800/50' },
    { bg: 'from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20', text: 'text-blue-700 dark:text-blue-300', border: 'border-blue-100/50 dark:border-blue-800/50' },
    { bg: 'from-purple-50 to-fuchsia-50 dark:from-purple-900/20 dark:to-fuchsia-900/20', text: 'text-purple-700 dark:text-purple-300', border: 'border-purple-100/50 dark:border-purple-800/50' },
    { bg: 'from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20', text: 'text-amber-700 dark:text-amber-300', border: 'border-amber-100/50 dark:border-amber-800/50' },
    { bg: 'from-rose-50 to-pink-50 dark:from-rose-900/20 dark:to-pink-900/20', text: 'text-rose-700 dark:text-rose-300', border: 'border-rose-100/50 dark:border-rose-800/50' },
];

export default function TopBar() {
    const { profile } = useSchoolProfile();
    const [theme, setTheme] = useState<'light' | 'dark'>('light');
    const [prayerTimes, setPrayerTimes] = useState<any>(null);
    const [nextPrayer, setNextPrayer] = useState<any>(null);
    const [adminName, setAdminName] = useState('');
    const [adminRole, setAdminRole] = useState('Administrateur');
    const [salawatVisible, setSalawatVisible] = useState(false);
    const [salawatColorIndex, setSalawatColorIndex] = useState(0);

    const pathname = usePathname();
    const router = useRouter();

    // "Retour" button: hidden on the dashboards. Pages visited inside the app are
    // remembered for this tab, so "Retour" never leaves the app: it goes to the
    // previous in-app page, or to the dashboard when there is none.
    const cleanPath = (pathname || '').replace(/\/+$/, '');
    const dashboard = cleanPath.startsWith('/secretary') ? '/secretary' : '/admin';
    const isDashboard = cleanPath === '/admin' || cleanPath === '/secretary' || cleanPath === '';
    useEffect(() => {
        if (!cleanPath) return;
        try {
            const stack: string[] = JSON.parse(sessionStorage.getItem('nav-stack') || '[]');
            if (stack[stack.length - 1] !== cleanPath) stack.push(cleanPath);
            sessionStorage.setItem('nav-stack', JSON.stringify(stack.slice(-50)));
        } catch { /* ignore */ }
    }, [cleanPath]);
    const goBack = () => {
        let stack: string[] = [];
        try { stack = JSON.parse(sessionStorage.getItem('nav-stack') || '[]'); } catch { /* ignore */ }
        stack.pop(); // current page
        const previous = stack.pop();
        sessionStorage.setItem('nav-stack', JSON.stringify(stack));
        router.push(previous && previous !== cleanPath ? previous : dashboard);
    };

    const user = useAuthStore(state => state.user);
    const page = useUiStore(state => state.page);
    const [searching, setSearching] = useState(false);
    const canSearch = dashboard === '/admin' || hasPermission(user?.permissions, 'eleves');

    // Load theme and user info
    useEffect(() => {
        const savedTheme = localStorage.getItem('app-theme') as 'light' | 'dark';
        if (savedTheme) {
            setTheme(savedTheme);
            document.documentElement.classList.toggle('dark', savedTheme === 'dark');
        }

        if (user) {
            const name = `${user.name} ${user.surname || ''}`.trim();
            setAdminName(name);
            setAdminRole(user.role === 'SUPER_ADMIN' ? 'Maintenance' : user.role === 'ADMIN' ? 'Administrateur' : 'Secrétaire');
        }

        // Fetch Athan Times
        const fetchAthan = async (lat: number, lon: number) => {
            try {
                const date = new Date();
                const res = await axios.get(`https://api.aladhan.com/v1/timings/${Math.floor(date.getTime() / 1000)}?latitude=${lat}&longitude=${lon}&method=3`);
                const timings = res.data.data.timings;
                setPrayerTimes(timings);

                // Identify next prayer
                const now = date.getHours() * 60 + date.getMinutes();
                const prayers = [
                    { name: 'Fajr', time: timings.Fajr },
                    { name: 'Dhuhr', time: timings.Dhuhr },
                    { name: 'Asr', time: timings.Asr },
                    { name: 'Maghrib', time: timings.Maghrib },
                    { name: 'Isha', time: timings.Isha }
                ];

                const upcoming = prayers.find(p => {
                    const [h, m] = p.time.split(':').map(Number);
                    return (h * 60 + m) > now;
                }) || prayers[0];

                setNextPrayer(upcoming);
            } catch (error) {
                console.error('Failed to fetch Athan times:', error);
            }
        };

        const getFallbackLocation = async () => {
            try {
                const res = await axios.get('https://ipapi.co/json/');
                if (res.data.latitude && res.data.longitude) {
                    fetchAthan(res.data.latitude, res.data.longitude);
                }
            } catch (e) {
                fetchAthan(33.5731, -7.5898); // Casablanca
            }
        };

        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => fetchAthan(position.coords.latitude, position.coords.longitude),
                () => getFallbackLocation(),
                { timeout: 5000 }
            );
        } else {
            getFallbackLocation();
        }
    }, [pathname, user]);

    // Salawat reminder: shows every 30 minutes for a short while, in a new color each time
    useEffect(() => {
        const showSalawat = () => {
            setSalawatColorIndex(prev => (prev + 1) % SALAWAT_COLORS.length);
            setSalawatVisible(true);
            setTimeout(() => setSalawatVisible(false), 20000);
        };

        showSalawat();
        const interval = setInterval(showSalawat, 30 * 60 * 1000);

        return () => clearInterval(interval);
    }, []);

    const toggleTheme = () => {
        // The page is the reference: the phone menu and Paramètres change it too
        const newTheme = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
        setTheme(newTheme);
        localStorage.setItem('app-theme', newTheme);
        document.documentElement.classList.toggle('dark', newTheme === 'dark');
    };

    return (
        <>
        <header className="h-topbar bg-white/80 max-lg:bg-white dark:bg-gray-900/80 max-lg:dark:bg-gray-900 lg:backdrop-blur-md border-b border-gray-200 dark:border-gray-700 fixed top-0 right-0 left-0 lg:left-72 z-20 px-3 lg:px-6 flex items-center justify-between transition-all duration-300">
            {/* Phones and tablets: back, page name, search */}
            <div className="lg:hidden flex items-center gap-2 w-full min-w-0">
                {isDashboard
                    ? <SchoolLogo src={profile.logo} name={profile.schoolName} className="w-10 h-10 shrink-0" />
                    : <button type="button" onClick={goBack} aria-label="Retour" className="w-11 h-11 -ml-1 shrink-0 flex items-center justify-center rounded-full text-gray-700 dark:text-gray-200 active:bg-gray-100 dark:active:bg-gray-800"><ArrowLeft size={22} /></button>}
                <div className="flex-1 min-w-0">
                    <p className="font-bold text-gray-900 dark:text-white truncate leading-tight">{isDashboard ? profile.schoolName : page.title}</p>
                    {(isDashboard ? adminName : page.section) && <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{isDashboard ? adminName : page.section}</p>}
                </div>
                {canSearch && <button type="button" onClick={() => setSearching(true)} aria-label="Chercher un élève" className="w-11 h-11 shrink-0 flex items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200"><Search size={20} /></button>}
            </div>

            {/* Left: back button */}
            <div className="hidden lg:flex items-center shrink-0">
                {!isDashboard && (
                    <button
                        onClick={goBack}
                        title="Retour à la page précédente"
                        className="flex items-center gap-2 px-3 py-2 rounded-full text-sm font-semibold text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                    >
                        <ArrowLeft size={18} />
                        <span className="hidden sm:inline">Retour</span>
                    </button>
                )}
            </div>

            {/* Right: Actions & Profile */}
            <div className="hidden lg:flex items-center gap-6">
                {/* Salawat Reminder */}
                {salawatVisible && (
                    <div
                        dir="rtl"
                        className={`hidden 2xl:flex items-center px-4 py-2 bg-gradient-to-r ${SALAWAT_COLORS[salawatColorIndex].bg} ${SALAWAT_COLORS[salawatColorIndex].text} rounded-2xl text-sm font-bold shadow-sm border ${SALAWAT_COLORS[salawatColorIndex].border} animate-in fade-in slide-in-from-top-2 duration-500 max-w-xs`}
                    >
                        <span className="truncate">{SALAWAT_TEXT}</span>
                    </div>
                )}

                {/* Athan Widget */}
                {nextPrayer && (
                    <div className="hidden lg:flex items-center gap-3 px-4 py-2 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20 text-emerald-700 dark:text-emerald-300 rounded-2xl text-sm font-bold shadow-sm border border-emerald-100/50 dark:border-emerald-800/50 group hover:scale-105 transition-all cursor-pointer">
                        <div className="p-1.5 bg-white/80 dark:bg-white/10 rounded-xl shadow-sm text-emerald-600">
                            <Timer size={18} className="group-hover:rotate-12 transition-transform" />
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[10px] uppercase tracking-widest text-emerald-500/80 leading-none mb-1">Prochain Athan</span>
                            <div className="flex items-center gap-2">
                                <span className="font-extrabold text-emerald-900 dark:text-emerald-100">{nextPrayer.name}</span>
                                <span className="w-1 h-1 bg-emerald-300 rounded-full"></span>
                                <span className="text-emerald-600 dark:text-emerald-400 font-black">{nextPrayer.time}</span>
                            </div>
                        </div>
                        <Sparkles size={14} className="text-amber-400 animate-pulse ml-1" />
                    </div>
                )}

                {/* User guide (PDF) */}
                <a
                    href="/guide/guide-youmed.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Guide d'utilisation"
                    className="flex items-center gap-2 px-3 py-2 rounded-full text-sm font-semibold text-indigo-600 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
                >
                    <BookOpen size={18} />
                    <span className="hidden sm:inline">Guide</span>
                </a>

                {/* Theme Toggle */}
                <button
                    onClick={toggleTheme}
                    className="p-2 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
                    title={theme === 'light' ? 'Passer en mode sombre' : 'Passer en mode clair'}
                >
                    {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
                </button>

                {/* Notifications */}
                <button className="p-2 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors relative">
                    <Bell size={20} />
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white dark:border-gray-900"></span>
                </button>

                {/* Vertical Divider */}
                <div className="phone:hidden h-8 w-px bg-gray-200 dark:bg-gray-700"></div>

                {/* Admin Profile */}
                <div className="flex items-center gap-3">
                    <div className="text-right hidden sm:block">
                        <p className="text-sm font-bold text-gray-800 dark:text-gray-200 leading-none">{adminName}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{adminRole}</p>
                    </div>
                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-600 to-purple-600 p-0.5 cursor-pointer">
                        <div className="w-full h-full rounded-full bg-white dark:bg-gray-800 p-0.5 flex items-center justify-center overflow-hidden">
                            {profile.logo ? (
                                <img
                                    src={profile.logo}
                                    alt="School Logo"
                                    className="w-full h-full object-contain"
                                />
                            ) : (
                                <img
                                    src={`https://ui-avatars.com/api/?name=${encodeURIComponent(adminName || 'User')}&background=random`}
                                    alt={adminName}
                                    className="w-full h-full rounded-full object-cover"
                                />
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </header>
        {searching && <StudentSearchSheet base={dashboard} onClose={() => setSearching(false)} />}
        </>
    );
}
