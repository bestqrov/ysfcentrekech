'use client';

import { Fragment, useMemo } from 'react';
import { Users, X } from 'lucide-react';
import { countStudents, CountRow } from '@/lib/studentCounts';

// Opened by the eye next to « Total Étudiants » / « Total Élèves »: students by section, level and class
export default function StudentCountsModal({ students, onClose }: { students: any[]; onClose: () => void }) {
    const { all, levels, severalSections } = useMemo(() => countStudents(students), [students]);
    const percent = (n: number) => all.total ? Math.round(n / all.total * 100) : 0;
    const cells = (r: CountRow) => [r.soutien, r.communication, r.formation].map((n, i) => (
        <td key={i} className="px-2 py-2.5 text-right tabular-nums">{n || <span className="text-gray-300">0</span>}</td>
    ));

    return (
        <div className="sheet fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
            <div role="dialog" aria-modal="true" aria-label="Répartition des élèves" className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                <div className="sticky top-0 p-5 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
                    <h4 className="font-semibold text-gray-900 text-sm flex items-center gap-2">
                        <Users size={16} className="text-blue-600" /> Répartition des élèves · {all.total}
                    </h4>
                    <button onClick={onClose} aria-label="Fermer" className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
                </div>

                <div className="p-5 phone:p-4 space-y-5">
                    <div>
                        <h5 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Par section</h5>
                        <div className="grid grid-cols-3 gap-3 phone:gap-2">
                            {([['Soutien', all.soutien, 'bg-blue-50 text-blue-700'], ['Communication', all.communication, 'bg-cyan-50 text-cyan-700'], ['Formation Pro', all.formation, 'bg-indigo-50 text-indigo-700']] as const).map(([label, n, cls]) => (
                                <div key={label} className={`rounded-xl p-3 ${cls}`}>
                                    <p className="text-xs font-medium">{label}</p>
                                    <p className="text-2xl font-bold">{n}</p>
                                </div>
                            ))}
                        </div>
                        {severalSections > 0 && (
                            <p className="mt-2 text-xs text-gray-500">{severalSections} élève{severalSections > 1 ? 's' : ''} dans plusieurs sections : compté{severalSections > 1 ? 's' : ''} dans chacune, une seule fois dans le total.</p>
                        )}
                    </div>

                    <div>
                        <h5 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Par niveau et classe</h5>
                        <div className="overflow-x-auto rounded-xl border border-gray-100">
                            <table className="w-full text-sm text-gray-700">
                                <thead className="bg-gray-50 text-xs text-gray-500">
                                    <tr>
                                        <th className="px-3 py-2.5 text-left font-semibold">Niveau</th>
                                        <th className="px-2 py-2.5 text-right font-semibold">Soutien</th>
                                        <th className="px-2 py-2.5 text-right font-semibold">Comm.</th>
                                        <th className="px-2 py-2.5 text-right font-semibold">Form.</th>
                                        <th className="px-3 py-2.5 text-right font-semibold">Total</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {levels.map(l => (
                                        <Fragment key={l.key}>
                                            <tr className="border-t border-gray-200 font-bold text-gray-900">
                                                <td className="px-3 py-2.5">{l.label} <span className="text-xs font-normal text-gray-500">{percent(l.total)} %</span></td>
                                                {cells(l)}
                                                <td className="px-3 py-2.5 text-right tabular-nums">{l.total}</td>
                                            </tr>
                                            {l.classes.map(c => (
                                                <tr key={c.label} className="border-t border-gray-50">
                                                    <td className={`pl-7 pr-3 py-2 ${c.key ? '' : 'italic text-amber-700'}`}>{c.label}</td>
                                                    {cells(c)}
                                                    <td className="px-3 py-2 text-right font-semibold tabular-nums">{c.total}</td>
                                                </tr>
                                            ))}
                                        </Fragment>
                                    ))}
                                    {!levels.length && <tr><td colSpan={5} className="px-3 py-6 text-center text-gray-500">Aucun élève</td></tr>}
                                </tbody>
                                <tfoot className="border-t-2 border-gray-200 bg-gray-50 font-bold text-gray-900">
                                    <tr><td className="px-3 py-2.5">Total</td>{cells(all)}<td className="px-3 py-2.5 text-right tabular-nums">{all.total}</td></tr>
                                </tfoot>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
