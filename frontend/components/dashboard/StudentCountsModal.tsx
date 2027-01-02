'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import { ChevronDown, Users, X } from 'lucide-react';
import { countStudents, CountRow } from '@/lib/studentCounts';
import { studentDepartments } from '@/lib/departments';

// Opened by the eye next to « Total Étudiants » / « Total Élèves »: students by section, level and class.
// The section chosen at the top filters both charts and the table.

type Section = 'all' | 'soutien' | 'communication' | 'formation';
const SECTIONS: [Section, string][] = [['all', 'Tous'], ['soutien', 'Soutien'], ['communication', 'Communication'], ['formation', 'Formation Pro']];

// A level keeps its colour whatever the filter (order checked for colour-blind readers)
const COLOR: Record<string, { fill: string; ink: string }> = {
    PRIMAIRE: { fill: 'bg-[#257de0] dark:bg-[#338ced]', ink: 'text-white' },
    COLLEGE: { fill: 'bg-[#f47230] dark:bg-[#e76624]', ink: 'text-gray-950' },
    LYCEE: { fill: 'bg-[#00b894] dark:bg-[#00a888]', ink: 'text-gray-950' },
    AUTRE: { fill: 'bg-[#f2a600] dark:bg-[#d28e05]', ink: 'text-gray-950' },
    NONE: { fill: 'bg-gray-400 dark:bg-gray-500', ink: 'text-gray-950' },
};

interface Tip { x: number; y: number; title: string; n: number; share: string }

export default function StudentCountsModal({ students, onClose }: { students: any[]; onClose: () => void }) {
    const [section, setSection] = useState<Section>('all');
    const [tip, setTip] = useState<Tip | null>(null);
    const [showTable, setShowTable] = useState(false);

    const whole = useMemo(() => countStudents(students), [students]);
    const { all, levels } = useMemo(
        () => section === 'all' ? whole : countStudents(students.filter(s => studentDepartments(s)[section])),
        [students, section, whole]);
    const sectionCount = (s: Section) => s === 'all' ? whole.all.total : whole.all[s];

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    const percent = (n: number, of: number) => {
        const p = of ? n / of * 100 : 0;
        return p > 0 && p < 1 ? '< 1 %' : `${Math.round(p)} %`;
    };
    const withClasses = levels.filter(l => l.classes.length);
    const max = Math.max(1, ...withClasses.flatMap(l => l.classes.map(c => c.total))); // one scale for every level

    // Same details with the mouse, a tap or the keyboard
    const tipFor = (title: string, n: number, share: string) => ({
        tabIndex: 0,
        role: 'img',
        'aria-label': `${title} : ${n} élève${n > 1 ? 's' : ''}, ${share}`,
        onPointerMove: (e: React.PointerEvent) => setTip({ x: e.clientX, y: e.clientY, title, n, share }),
        onPointerLeave: () => setTip(null),
        onFocus: (e: React.FocusEvent) => { const r = e.currentTarget.getBoundingClientRect(); setTip({ x: r.left + r.width / 2, y: r.top, title, n, share }); },
        onBlur: () => setTip(null),
    });
    const cells = (r: CountRow) => [r.soutien, r.communication, r.formation].map((n, i) => (
        <td key={i} className={`px-2 py-2 text-right tabular-nums ${n ? '' : 'text-gray-400'}`}>{n}</td>
    ));
    const card = 'rounded-2xl border border-gray-200 dark:border-slate-700 p-5 phone:p-4';
    const focus = 'outline-none focus-visible:ring-2 focus-visible:ring-blue-500';

    return (
        <div className="sheet fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
            <div role="dialog" aria-modal="true" aria-label="Répartition des élèves" onClick={e => e.stopPropagation()} onScroll={() => setTip(null)}
                className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 text-gray-900 dark:text-slate-100 shadow-2xl">

                <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-6 phone:px-4 py-4">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 dark:bg-slate-800 text-blue-600 dark:text-blue-400"><Users size={22} /></div>
                    <div className="flex-1">
                        <h2 className="text-lg font-bold leading-tight">Répartition des élèves</h2>
                        <p className="text-sm text-gray-500 dark:text-slate-400">Par section, niveau et classe</p>
                    </div>
                    <button onClick={onClose} aria-label="Fermer" className={`rounded-full p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-800 ${focus}`}><X size={20} /></button>
                </div>

                <div className="space-y-5 p-6 phone:p-4">
                    {/* Sections: the numbers, and the filter of everything below */}
                    <div>
                        <div className="grid grid-cols-4 phone:grid-cols-2 gap-3">
                            {SECTIONS.map(([key, label]) => (
                                <button key={key} onClick={() => { setSection(key); setTip(null); }} aria-pressed={section === key}
                                    className={`rounded-2xl border p-4 phone:p-3 text-left transition-colors ${focus} ${section === key
                                        ? 'border-blue-600 bg-blue-50 dark:bg-slate-800 ring-1 ring-blue-600'
                                        : 'border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800'}`}>
                                    <span className="block text-sm text-gray-600 dark:text-slate-300">{label}</span>
                                    <span className="mt-1 block text-3xl phone:text-2xl font-bold">{sectionCount(key)}</span>
                                </button>
                            ))}
                        </div>
                        {whole.severalSections > 0 && (
                            <p className="mt-2 text-xs text-gray-500 dark:text-slate-400">{whole.severalSections} élève{whole.severalSections > 1 ? 's' : ''} dans plusieurs sections : compté{whole.severalSections > 1 ? 's' : ''} dans chacune, une seule fois dans « Tous ».</p>
                        )}
                    </div>

                    {all.total === 0 ? <p className={`${card} text-center text-gray-500`}>Aucun élève dans cette section</p> : (
                        <>
                            <section className={card}>
                                <h3 className="font-bold">Niveaux scolaires</h3>
                                <p className="text-sm text-gray-500 dark:text-slate-400">Part de chaque niveau sur {all.total} élève{all.total > 1 ? 's' : ''}</p>
                                <div className="mt-4 flex h-7 gap-0.5">
                                    {levels.map(l => (
                                        <div key={l.key} {...tipFor(l.label, l.total, percent(l.total, all.total))} style={{ flexGrow: l.total, flexBasis: 0 }}
                                            className={`flex min-w-[4px] items-center rounded text-xs font-bold transition-[flex-grow,filter] duration-300 hover:brightness-110 ${COLOR[l.key].fill} ${COLOR[l.key].ink} ${focus}`}>
                                            {l.total / all.total >= 0.15 && <span className="pl-2">{percent(l.total, all.total)}</span>}
                                        </div>
                                    ))}
                                </div>
                                <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                                    {levels.map(l => (
                                        <li key={l.key} className="flex items-center gap-2">
                                            <span className={`h-3 w-3 rounded-sm ${COLOR[l.key].fill}`} />
                                            <span className="text-gray-600 dark:text-slate-300">{l.label}</span>
                                            <b>{l.total}</b>
                                        </li>
                                    ))}
                                </ul>
                            </section>

                            {withClasses.length > 0 && (
                                <section className={card}>
                                    <h3 className="font-bold">Classes</h3>
                                    <p className="text-sm text-gray-500 dark:text-slate-400">Nombre d&apos;élèves par classe, même échelle pour tous les niveaux</p>
                                    <div className={`mt-4 grid grid-cols-1 gap-x-8 gap-y-6 ${withClasses.length === 3 ? 'md:grid-cols-3' : withClasses.length === 2 ? 'md:grid-cols-2' : ''}`}>
                                        {withClasses.map(l => (
                                            <div key={l.key}>
                                                <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                                                    <span className={`h-3 w-3 rounded-sm ${COLOR[l.key].fill}`} />{l.label}
                                                </h4>
                                                {l.classes.map(c => (
                                                    <div key={c.label} {...tipFor(`${l.label} · ${c.label}`, c.total, `${percent(c.total, l.total)} du niveau`)}
                                                        className={`group rounded-lg py-1.5 text-sm ${focus}`}>
                                                        <span className={c.key ? 'text-gray-600 dark:text-slate-300' : 'italic text-gray-500 dark:text-slate-400'}>{c.label}</span>
                                                        <div className="mt-1 flex items-center gap-2 border-l border-gray-300 dark:border-slate-600 pr-9">
                                                            <div style={{ width: `${c.total / max * 100}%` }}
                                                                className={`h-3 min-w-[3px] shrink-0 rounded-r transition-[width,filter] duration-300 group-hover:brightness-110 ${c.key ? COLOR[l.key].fill : COLOR.NONE.fill}`} />
                                                            <b className="tabular-nums">{c.total}</b>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            )}

                            <section>
                                <button onClick={() => setShowTable(v => !v)} aria-expanded={showTable} className={`flex items-center gap-2 rounded-lg px-1 py-1 text-sm font-semibold text-blue-600 dark:text-blue-400 ${focus}`}>
                                    <ChevronDown size={16} className={`transition-transform ${showTable ? 'rotate-180' : ''}`} />
                                    {showTable ? 'Masquer le tableau' : 'Voir le tableau détaillé'}
                                </button>
                                {showTable && (
                                    <div className="mt-2 overflow-x-auto rounded-2xl border border-gray-200 dark:border-slate-700">
                                        <table className="w-full text-sm">
                                            <thead className="bg-gray-50 dark:bg-slate-800 text-xs text-gray-600 dark:text-slate-300">
                                                <tr>
                                                    <th className="px-4 phone:px-3 py-2.5 text-left font-semibold">Niveau</th>
                                                    <th className="px-2 py-2.5 text-right font-semibold">Soutien</th>
                                                    <th className="px-2 py-2.5 text-right font-semibold">Comm.</th>
                                                    <th className="px-2 py-2.5 text-right font-semibold">Form.</th>
                                                    <th className="px-4 phone:px-3 py-2.5 text-right font-semibold">Total</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {levels.map(l => (
                                                    <Fragment key={l.key}>
                                                        <tr className="border-t border-gray-200 dark:border-slate-700 font-bold">
                                                            <td className="px-4 phone:px-3 py-2">{l.label}</td>{cells(l)}<td className="px-4 phone:px-3 py-2 text-right tabular-nums">{l.total}</td>
                                                        </tr>
                                                        {l.classes.map(c => (
                                                            <tr key={c.label} className="border-t border-gray-100 dark:border-slate-800 text-gray-600 dark:text-slate-300">
                                                                <td className="pl-8 phone:pl-6 pr-3 py-2">{c.label}</td>{cells(c)}<td className="px-4 phone:px-3 py-2 text-right tabular-nums">{c.total}</td>
                                                            </tr>
                                                        ))}
                                                    </Fragment>
                                                ))}
                                            </tbody>
                                            <tfoot className="border-t-2 border-gray-300 dark:border-slate-600 font-bold">
                                                <tr><td className="px-4 phone:px-3 py-2.5">Total</td>{cells(all)}<td className="px-4 phone:px-3 py-2.5 text-right tabular-nums">{all.total}</td></tr>
                                            </tfoot>
                                        </table>
                                    </div>
                                )}
                            </section>
                        </>
                    )}
                </div>
            </div>

            {tip && (
                <div aria-hidden style={{ left: Math.min(Math.max(tip.x, 90), window.innerWidth - 90), top: Math.max(tip.y - 12, 60) }}
                    className="pointer-events-none fixed z-20 w-max max-w-[170px] -translate-x-1/2 -translate-y-full rounded-xl bg-gray-900 dark:bg-slate-700 px-3 py-2 text-xs text-gray-200 shadow-xl">
                    <p className="text-sm font-bold text-white">{tip.n} élève{tip.n > 1 ? 's' : ''} · {tip.share}</p>
                    <p>{tip.title}</p>
                </div>
            )}
        </div>
    );
}
