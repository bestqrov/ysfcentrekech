'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Moon, RotateCcw, Save, Sun } from 'lucide-react';
import api from '@/lib/api';
import { AppTheme, DEFAULT_THEME, FONTS, PRIMARY_PRESETS, SIDEBAR_PRESETS, applyTheme, isLightColor } from '@/lib/theme';
import { fetchSchoolProfile, readCachedProfile } from '@/hooks/useSchoolProfile';

// Paramètres › Thème: main colour, menu colour, font (saved for the whole
// centre) and light / dark mode (this device). Changes preview live.
export default function ThemeSettings() {
    const saved = useRef<AppTheme>(readCachedProfile().theme || DEFAULT_THEME);
    const [theme, setTheme] = useState<AppTheme>(saved.current);
    const [dark, setDark] = useState(false);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

    useEffect(() => { setDark(document.documentElement.classList.contains('dark')); }, []);
    // Live preview; leaving the tab without saving puts the saved look back
    useEffect(() => { applyTheme(theme); }, [theme]);
    useEffect(() => () => applyTheme(readCachedProfile().theme), []);

    const update = (patch: Partial<AppTheme>) => { setMessage(null); setTheme(t => ({ ...t, ...patch })); };

    const toggleDark = (on: boolean) => {
        setDark(on);
        document.documentElement.classList.toggle('dark', on);
        localStorage.setItem('app-theme', on ? 'dark' : 'light');
    };

    const save = async () => {
        setSaving(true);
        setMessage(null);
        try {
            await api.put('/settings', { theme });
            saved.current = theme;
            await fetchSchoolProfile(true); // every open page picks it up
            setMessage({ ok: true, text: 'Thème enregistré pour tout le centre' });
        } catch (e: any) {
            setMessage({ ok: false, text: e?.response?.data?.error || "Échec de l'enregistrement" });
        } finally {
            setSaving(false);
        }
    };

    const Swatch = ({ hex, name, active, onClick }: { hex: string; name: string; active: boolean; onClick: () => void }) => (
        <button type="button" onClick={onClick} title={name}
            className={`group flex flex-col items-center gap-1.5 rounded-xl p-2 transition ${active ? 'bg-gray-100 dark:bg-gray-700' : 'hover:bg-gray-50 dark:hover:bg-gray-800'}`}>
            <span className="relative flex h-10 w-10 items-center justify-center rounded-full border border-black/10 shadow-sm" style={{ background: hex }}>
                {active && <Check size={18} className={isLightColor(hex) ? 'text-gray-900' : 'text-white'} />}
            </span>
            <span className="text-[11px] font-medium text-gray-600 dark:text-gray-300">{name}</span>
        </button>
    );

    const CustomColor = ({ value, onChange }: { value: string | null; onChange: (hex: string) => void }) => (
        <label className="flex flex-col items-center gap-1.5 rounded-xl p-2 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer" title="Couleur personnalisée">
            <input type="color" value={value || '#2563eb'} onChange={e => onChange(e.target.value)} className="h-10 w-10 cursor-pointer rounded-full border border-black/10 bg-transparent p-0" />
            <span className="text-[11px] font-medium text-gray-600 dark:text-gray-300">Autre…</span>
        </label>
    );

    const section = 'rounded-2xl border border-gray-200 dark:border-gray-700 p-5';
    const title = 'mb-1 font-bold text-gray-800 dark:text-gray-100';
    const hint = 'mb-4 text-sm text-gray-500 dark:text-gray-400';

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-1">Apparence de l&apos;application</h2>
                <p className="text-gray-600 dark:text-gray-400">Les couleurs et la police s&apos;appliquent à tous les comptes du centre. Aperçu en direct.</p>
            </div>

            <div className={section}>
                <h3 className={title}>Couleur principale</h3>
                <p className={hint}>Boutons, liens, onglets, éléments actifs…</p>
                <div className="flex flex-wrap gap-1">
                    {PRIMARY_PRESETS.map(p => <Swatch key={p.hex} {...p} active={(theme.primary || '#2563eb') === p.hex} onClick={() => update({ primary: p.hex === '#2563eb' ? null : p.hex })} />)}
                    <CustomColor value={theme.primary} onChange={hex => update({ primary: hex })} />
                </div>
            </div>

            <div className={section}>
                <h3 className={title}>Couleur du menu</h3>
                <p className={hint}>Fond du menu latéral. Le texte passe en sombre automatiquement sur une couleur claire.</p>
                <div className="flex flex-wrap gap-1">
                    {SIDEBAR_PRESETS.map(p => <Swatch key={p.hex} {...p} active={(theme.sidebar || '#1e293b') === p.hex} onClick={() => update({ sidebar: p.hex === '#1e293b' ? null : p.hex })} />)}
                    <CustomColor value={theme.sidebar} onChange={hex => update({ sidebar: hex })} />
                </div>
            </div>

            <div className={section}>
                <h3 className={title}>Police</h3>
                <p className={hint}>Pour tout le texte de l&apos;application.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {FONTS.map(f => {
                        const active = (theme.font || 'system') === f.key;
                        return (
                            <button key={f.key} type="button" onClick={() => update({ font: f.key === 'system' ? null : f.key })}
                                className={`rounded-xl border-2 p-3 text-left transition ${active ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'}`}
                                style={{ fontFamily: f.css }}>
                                <p className="text-lg font-bold text-gray-900 dark:text-gray-100">Aa Bb 123</p>
                                {(f.key === 'cairo' || f.key === 'tajawal') && <p className="text-gray-700 dark:text-gray-300" dir="rtl">أكاديمية</p>}
                                <p className="mt-1 text-xs text-gray-500">{f.name}</p>
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className={section}>
                <h3 className={title}>Mode d&apos;affichage</h3>
                <p className={hint}>Propre à cet appareil (chaque utilisateur choisit le sien).</p>
                <div className="flex gap-3">
                    {[{ on: false, label: 'Clair', Icon: Sun }, { on: true, label: 'Sombre', Icon: Moon }].map(({ on, label, Icon }) => (
                        <button key={label} type="button" onClick={() => toggleDark(on)}
                            className={`flex items-center gap-2 rounded-xl border-2 px-5 py-3 font-semibold ${dark === on ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300' : 'border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-300'}`}>
                            <Icon size={18} /> {label}
                        </button>
                    ))}
                </div>
            </div>

            {message && (
                <p className={`rounded-xl px-4 py-3 text-sm font-semibold ${message.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{message.text}</p>
            )}

            <div className="flex flex-wrap justify-end gap-3">
                <button type="button" onClick={() => update(DEFAULT_THEME)} className="flex items-center gap-2 rounded-xl border border-gray-200 dark:border-gray-700 px-5 py-3 font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800">
                    <RotateCcw size={18} /> Couleurs d&apos;origine
                </button>
                <button type="button" onClick={save} disabled={saving} className="flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 px-8 py-3 font-bold text-white">
                    <Save size={18} /> {saving ? 'Enregistrement…' : 'Enregistrer le thème'}
                </button>
            </div>
        </div>
    );
}
