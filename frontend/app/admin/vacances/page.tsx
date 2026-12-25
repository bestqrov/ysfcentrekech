'use client';

import { useEffect, useRef, useState } from 'react';
import { CalendarHeart, FileText, Plus, Save, Trash2, Upload, Wand2 } from 'lucide-react';
import api from '@/lib/api';
import { fetchSchoolProfile } from '@/hooks/useSchoolProfile';
import { Holiday, HolidayType, HOLIDAY_TYPES, typeOf, nationalHolidays, schoolYearStart, fmtRange, hasMoroccoCalendar, moroccoCalendar } from '@/lib/holidays';

type Calendar = { fileName: string; mimeType: string; size: number; uploadedAt: string; url: string } | null;

// Organisation › Vacances & fêtes: holidays by type + the official calendar file,
// shown in the teacher space and on the parents' / students' pages
export default function HolidaysPage() {
    const [holidays, setHolidays] = useState<Holiday[]>([]);
    const [calendar, setCalendar] = useState<Calendar>(null);
    const [form, setForm] = useState<Holiday>({ label: '', start: '', end: '', type: 'SCHOOL' });
    const [dirty, setDirty] = useState(false);
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
    const fileRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        api.get('/settings/public').then(r => setHolidays((r.data.data?.holidays || []).map((h: Holiday) => ({ ...h, type: typeOf(h) })))).catch(() => { });
        api.get('/settings/holiday-calendar').then(r => setCalendar(r.data.data)).catch(() => { });
    }, []);

    const sorted = [...holidays].sort((a, b) => a.start.localeCompare(b.start));
    const change = (list: Holiday[]) => { setHolidays(list); setDirty(true); setMsg(null); };

    const add = () => {
        if (!form.label.trim() || !form.start) return setMsg({ ok: false, text: 'Nom et date de début requis' });
        const end = form.end && form.end >= form.start ? form.end : form.start;
        change([...holidays, { ...form, label: form.label.trim(), end }]);
        setForm({ label: '', start: '', end: '', type: form.type });
    };

    const addNational = () => {
        const year = schoolYearStart();
        const fresh = nationalHolidays(year).filter(n => !holidays.some(h => h.start === n.start && typeOf(h) === 'NATIONAL'));
        if (!fresh.length) return setMsg({ ok: true, text: 'Les fêtes nationales de cette année sont déjà ajoutées' });
        change([...holidays, ...fresh]);
        setMsg({ ok: true, text: `${fresh.length} fêtes nationales ${year}-${year + 1} ajoutées — pensez à enregistrer` });
    };

    // Whole calendar of the school year (national + school + religious), skipping
    // dates already in the list
    const addFullCalendar = () => {
        const year = schoolYearStart();
        const same = (a: Holiday, b: Holiday) => a.start === b.start && typeOf(a) === typeOf(b);
        const fresh = moroccoCalendar(year).filter(n => !holidays.some(h => same(h, n)));
        if (!fresh.length) return setMsg({ ok: true, text: `Le calendrier ${year}-${year + 1} est déjà complet` });
        change([...holidays, ...fresh]);
        setMsg({ ok: true, text: `${fresh.length} dates ${year}-${year + 1} ajoutées (vacances, fêtes nationales et religieuses) — vérifiez puis enregistrez` });
    };

    const save = async () => {
        setBusy(true); setMsg(null);
        try {
            await api.put('/settings', { holidays });
            await fetchSchoolProfile(true);
            setDirty(false);
            setMsg({ ok: true, text: 'Enregistré : visible dans l’espace professeur et sur les pages des parents' });
        } catch (e: any) { setMsg({ ok: false, text: e?.response?.data?.error || "Échec de l'enregistrement" }); }
        finally { setBusy(false); }
    };

    const upload = async (f: File) => {
        if (f.size > 5 * 1024 * 1024) return setMsg({ ok: false, text: 'Fichier trop lourd (5 Mo maximum)' });
        setBusy(true); setMsg(null);
        try {
            const fileData = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(f); });
            const r = await api.put('/settings/holiday-calendar', { fileData, fileName: f.name });
            setCalendar(r.data.data);
            setMsg({ ok: true, text: 'Calendrier publié pour les professeurs, élèves et parents' });
        } catch (e: any) { setMsg({ ok: false, text: e?.response?.data?.error || "Échec de l'envoi" }); }
        finally { setBusy(false); }
    };

    const removeCalendar = async () => {
        if (!confirm('Retirer le calendrier officiel ?')) return;
        await api.delete('/settings/holiday-calendar'); setCalendar(null);
    };

    const input = 'px-3 py-2 rounded-lg border border-gray-200 bg-white dark:bg-gray-800 dark:border-gray-700';

    return (
        <div className="space-y-6 max-w-5xl">
            <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2"><CalendarHeart className="text-blue-600" /> Vacances &amp; jours fériés</h1>
                <p className="text-gray-500 text-sm">Affichés dans l&apos;espace des professeurs, le tableau de bord de la secrétaire et les pages des élèves et des parents (toutes les dates à venir de l&apos;année).</p>
            </div>

            {msg && <p className={`rounded-xl px-4 py-3 text-sm font-semibold ${msg.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{msg.text}</p>}

            {/* Official calendar document */}
            <section className="rounded-2xl bg-white dark:bg-gray-800 border p-5">
                <h2 className="font-bold text-gray-900 dark:text-white mb-1">Calendrier officiel (document)</h2>
                <p className="text-sm text-gray-500 mb-4">Vous avez le calendrier du ministère ou de l&apos;établissement ? Publiez-le tel quel (PDF ou image, 5 Mo max). Sinon, saisissez les dates ci-dessous.</p>
                <input ref={fileRef} type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="hidden" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(f); }} />
                {calendar ? (
                    <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-gray-50 dark:bg-gray-900 px-4 py-3">
                        <FileText className="text-blue-600" />
                        <a href={calendar.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-700 hover:underline flex-1 min-w-0 truncate">{calendar.fileName}</a>
                        <span className="text-xs text-gray-500">{Math.max(1, Math.round(calendar.size / 1024))} Ko · {new Date(calendar.uploadedAt).toLocaleDateString('fr-FR')}</span>
                        <button onClick={() => fileRef.current?.click()} disabled={busy} className="text-sm font-semibold text-gray-700 hover:underline">Remplacer</button>
                        <button onClick={removeCalendar} className="text-sm text-red-600 hover:underline">Retirer</button>
                    </div>
                ) : (
                    <button onClick={() => fileRef.current?.click()} disabled={busy} className="flex items-center gap-2 rounded-xl border-2 border-dashed border-gray-300 px-5 py-4 text-gray-600 hover:bg-gray-50 w-full justify-center font-semibold">
                        <Upload size={18} /> Envoyer le calendrier (PDF ou image)
                    </button>
                )}
            </section>

            {/* Add a holiday */}
            <section className="rounded-2xl bg-white dark:bg-gray-800 border p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-bold text-gray-900 dark:text-white">Ajouter une date</h2>
                    <div className="flex flex-wrap gap-2">
                        {hasMoroccoCalendar() && (
                            <button onClick={addFullCalendar} className="flex items-center gap-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl px-3 py-2">
                                <Wand2 size={16} /> Remplir le calendrier Maroc {schoolYearStart()}-{schoolYearStart() + 1}
                            </button>
                        )}
                        <button onClick={addNational} className="flex items-center gap-2 text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                            <Wand2 size={16} /> Fêtes nationales seulement
                        </button>
                    </div>
                </div>
                <div className="flex flex-wrap gap-2">
                    {(Object.keys(HOLIDAY_TYPES) as HolidayType[]).map(t => (
                        <button key={t} onClick={() => setForm(f => ({ ...f, type: t }))}
                            className={`rounded-xl border px-3 py-2 text-sm font-semibold ${form.type === t ? HOLIDAY_TYPES[t].chip + ' ring-2 ring-offset-1 ring-blue-400' : 'border-gray-200 text-gray-600'}`}>
                            {HOLIDAY_TYPES[t].icon} {HOLIDAY_TYPES[t].label}
                        </button>
                    ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <input className={`${input} flex-1 min-w-[220px] phone:basis-full`} placeholder={form.type === 'RELIGIOUS' ? 'Ex : Aïd Al-Fitr' : form.type === 'NATIONAL' ? 'Ex : Fête du Trône' : 'Ex : Vacances de printemps'} value={form.label} onChange={e => setForm(f => ({ ...f, label: e.target.value }))} />
                    <input type="date" className={input} value={form.start} onChange={e => setForm(f => ({ ...f, start: e.target.value }))} />
                    <span className="text-gray-400">→</span>
                    <input type="date" className={input} value={form.end} onChange={e => setForm(f => ({ ...f, end: e.target.value }))} title="Laisser vide pour un seul jour" />
                    <button onClick={add} className="flex items-center gap-1.5 rounded-xl bg-gray-900 text-white px-4 py-2 font-semibold"><Plus size={16} /> Ajouter</button>
                </div>
                <p className="text-xs text-gray-500">🕌 Les fêtes religieuses suivent le calendrier lunaire : le calendrier Maroc met leurs dates prévues, à corriger si l&apos;annonce officielle décale d&apos;un jour. Vacances scolaires : décision du Ministère de l&apos;Éducation nationale (n° 047.26). Date de fin vide = un seul jour.</p>
            </section>

            {/* List by type */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(Object.keys(HOLIDAY_TYPES) as HolidayType[]).map(t => {
                    const items = sorted.filter(h => typeOf(h) === t);
                    return (
                        <div key={t} className="rounded-2xl bg-white dark:bg-gray-800 border p-4">
                            <p className="font-bold text-gray-900 dark:text-white mb-3 flex items-center gap-2"><span className={`w-2 h-2 rounded-full ${HOLIDAY_TYPES[t].dot}`} />{HOLIDAY_TYPES[t].icon} {HOLIDAY_TYPES[t].label} <span className="text-xs font-normal text-gray-400">({items.length})</span></p>
                            {items.length === 0 ? <p className="text-sm text-gray-400">Aucune date.</p> : (
                                <div className="space-y-1.5">
                                    {items.map(h => (
                                        <div key={`${h.label}-${h.start}`} className={`group flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm ${HOLIDAY_TYPES[t].chip}`}>
                                            <span className="flex-1 min-w-0"><b className="block truncate">{h.label}</b><span className="text-xs opacity-80">{fmtRange(h)}</span></span>
                                            <button onClick={() => change(holidays.filter(x => x !== h))} className="opacity-50 hover:opacity-100 text-red-600" title="Retirer"><Trash2 size={15} /></button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}
            </section>

            <div className="sticky bottom-4 flex justify-end">
                <button onClick={save} disabled={busy || !dirty} className="flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-6 phone:px-4 py-3 font-bold shadow-lg">
                    <Save size={18} /> {dirty ? 'Enregistrer les dates' : 'Dates enregistrées'}
                </button>
            </div>
        </div>
    );
}
