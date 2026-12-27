'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import readXlsxFile from 'read-excel-file';
import writeXlsxFile from 'write-excel-file';
import { Download, FileSpreadsheet, Upload, CheckCircle2, AlertTriangle, XCircle, Loader2, ArrowLeft, RotateCcw, Pencil, Trash2 } from 'lucide-react';
import api from '@/lib/api';
import { mapPricingLevel, SCHOOL_LEVELS } from '@/lib/levels';
import { TEMPLATE, parseCsv, tableToRows } from '@/lib/importStudents';

// Élèves › Importer (Excel): the file is read in the browser, the server checks
// every line (dry run) and then creates the students' records.

interface Report { row: number; status: 'ok' | 'duplicate' | 'error'; name: string; level: string | null; subjects: { label: string; price: number }[]; group: string | null; errors: string[]; warnings: string[]; studentId?: string }
interface Result { report: Report[]; counts: { total: number; ok: number; duplicate: number; error: number; imported: number } }

const STATUS = {
    ok: { label: 'Prêt', cls: 'bg-green-100 text-green-700', Icon: CheckCircle2 },
    duplicate: { label: 'Déjà inscrit', cls: 'bg-amber-100 text-amber-800', Icon: AlertTriangle },
    error: { label: 'Erreur', cls: 'bg-red-100 text-red-700', Icon: XCircle },
};

export default function ImportStudentsPage() {
    const [fileName, setFileName] = useState('');
    const [rows, setRows] = useState<Record<string, string>[]>([]);
    const [missing, setMissing] = useState<string[]>([]);
    const [preview, setPreview] = useState<Result | null>(null);
    const [done, setDone] = useState<Result | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [filter, setFilter] = useState<'all' | 'ok' | 'duplicate' | 'error'>('all');
    const fileRef = useRef<HTMLInputElement>(null);
    const [pricing, setPricing] = useState<any[]>([]);
    const [groups, setGroups] = useState<any[]>([]);

    useEffect(() => {
        api.get('/pricing').then(r => setPricing((r.data?.data || []).filter((p: any) => ['SOUTIEN', 'COMMUNICATION'].includes(p.category)))).catch(() => { });
        // Soutien and Communication groups (a student can be put in one from the file)
        Promise.all(['SOUTIEN', 'COMMUNICATION'].map(type => api.get('/groups', { params: { type } })))
            .then(rs => setGroups(rs.flatMap(r => r.data?.data || []))).catch(() => { });
    }, []);

    const downloadTemplate = async () => {
        const head = (v: string) => ({ value: v, fontWeight: 'bold' as const, backgroundColor: '#e0f2fe' });
        const sheet1 = [TEMPLATE.map(c => head(c.header)), ...[0, 1].map(i => TEMPLATE.map(c => ({ value: c.example[i] })))];
        const namesByLevel = (category: string) => SCHOOL_LEVELS.map(l => [l.label, Array.from(new Set(pricing.filter(p => p.category === category && ['ALL', l.key].includes(mapPricingLevel(p.level || ''))).map(p => p.subject))).join(', ')]);
        const subjectsByLevel = namesByLevel('SOUTIEN');
        const languagesByLevel = namesByLevel('COMMUNICATION');
        const help = [
            [head('Colonne'), head('À remplir')],
            [{ value: 'Prénom' }, { value: 'Obligatoire' }],
            [{ value: 'Niveau' }, { value: 'Obligatoire : Primaire, Collège ou Lycée (CP… CE6, 1AC… 3AC, TC, 1BAC, 2BAC sont aussi acceptés)' }],
            [{ value: 'Matières (Soutien)' }, { value: 'Séparées par des virgules, avec les noms de Finance › Prix (liste ci-dessous). Vide si l’élève ne fait que les langues' }],
            [{ value: 'Langues (Communication)' }, { value: 'Séparées par des virgules : Française, Anglaise, Allemande… (section Communication de Finance › Prix). Vide si l’élève ne fait que le soutien' }],
            [{ value: 'Groupe' }, { value: 'Facultatif : nom exact d’un groupe (soutien ou langues)' }],
            [{ value: '' }, { value: '' }],
            [head('Niveau'), head('Matières disponibles (Finance › Prix)')],
            ...subjectsByLevel.map(([a, b]) => [{ value: a }, { value: b || '—' }]),
            [{ value: '' }, { value: '' }],
            [head('Niveau'), head('Langues disponibles (Communication)')],
            ...languagesByLevel.map(([a, b]) => [{ value: a }, { value: b || '—' }]),
            [{ value: '' }, { value: '' }],
            [head('Groupes'), { value: '' }],
            ...groups.map(g => [{ value: g.name }, { value: [g.type === 'COMMUNICATION' ? 'Communication' : 'Soutien', g.subject, g.level].filter(Boolean).join(' · ') }]),
        ];
        await writeXlsxFile([sheet1, help] as any, {
            sheets: ['Élèves', 'Aide'],
            columns: [TEMPLATE.map(() => ({ width: 22 })), [{ width: 26 }, { width: 90 }]],
            fileName: 'modele-import-eleves.xlsx',
        } as any);
    };

    const readFile = async (f: File) => {
        setError(''); setPreview(null); setDone(null); setFilter('all');
        try {
            const table: unknown[][] = f.name.toLowerCase().endsWith('.csv') ? parseCsv(await f.text()) : await readXlsxFile(f) as unknown[][];
            const { rows: parsed, missing: miss } = tableToRows(table);
            const list = parsed.map((r, i) => ({ ...r, _line: String(i + 2) }));
            setMissing(miss);
            setFileName(f.name);
            setRows(list);
            setBusy(true);
            const r = await api.post('/students/import', { rows: list, dryRun: true });
            setPreview(r.data.data);
        } catch (e: any) {
            setError(e?.response?.data?.error || e?.message || 'Fichier illisible');
            setRows([]);
        } finally { setBusy(false); }
    };

    // Re-check after a row is edited or removed in the preview
    const recheck = async (list: Record<string, string>[]) => {
        setRows(list);
        if (!list.length) { setPreview(null); return; }
        setBusy(true); setError('');
        try { setPreview((await api.post('/students/import', { rows: list, dryRun: true })).data.data); }
        catch (e: any) { setError(e?.response?.data?.error || 'Vérification impossible'); }
        finally { setBusy(false); }
    };
    const [editing, setEditing] = useState<number | null>(null); // index in rows
    const [draft, setDraft] = useState<Record<string, string>>({});
    const startEdit = (i: number) => {
        const r = rows[i];
        const full = r.fullName && !r.name ? r.fullName.split(' ') : null;
        setDraft({ ...r, name: full ? full[0] : (r.name || ''), surname: full ? full.slice(1).join(' ') : (r.surname || ''), fullName: '' });
        setEditing(i);
    };
    const saveEdit = async () => {
        if (editing === null) return;
        const list = rows.map((r, i) => i === editing ? draft : r);
        setEditing(null);
        await recheck(list);
    };
    const removeRow = async (i: number) => {
        if (!confirm(`Retirer « ${[rows[i].name, rows[i].surname].filter(Boolean).join(' ') || rows[i].fullName || 'cet élève'} » de l'import ?`)) return;
        await recheck(rows.filter((_, k) => k !== i));
    };

    const runImport = async () => {
        setBusy(true); setError('');
        try {
            const r = await api.post('/students/import', { rows });
            setDone(r.data.data); setPreview(null); setFilter('all');
        } catch (e: any) { setError(e?.response?.data?.error || "Échec de l'import"); }
        finally { setBusy(false); }
    };

    const reset = () => { setRows([]); setPreview(null); setDone(null); setFileName(''); setError(''); setMissing([]); };
    const result = done || preview;
    const shown = useMemo(() => (result?.report || []).filter(r => filter === 'all' || r.status === filter), [result, filter]);
    const levelName = (l: string | null) => SCHOOL_LEVELS.find(x => x.key === l)?.label || '—';

    return (
        <div className="space-y-6 max-w-6xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <Link href="/admin/students" className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1 mb-1"><ArrowLeft size={14} /> Élèves</Link>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2"><FileSpreadsheet className="text-green-600" /> Importer des élèves (Excel)</h1>
                    <p className="text-sm text-gray-500">Chaque élève reçoit son dossier : niveau, établissement, parent, matières et mensualités (prix de Finance › Prix), carte et lien parents.</p>
                </div>
                <button onClick={downloadTemplate} className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm font-semibold text-green-700 hover:bg-green-100">
                    <Download size={18} /> Télécharger le modèle Excel
                </button>
            </div>

            {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}

            {!result && (
                <div className="rounded-2xl border-2 border-dashed border-gray-300 bg-white dark:bg-gray-800 p-10 text-center"
                    onDragOver={e => e.preventDefault()}
                    onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) readFile(f); }}>
                    <input ref={fileRef} type="file" accept=".xlsx,.csv" className="hidden" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) readFile(f); }} />
                    {busy ? <Loader2 className="mx-auto animate-spin text-gray-400" size={40} /> : <Upload className="mx-auto text-gray-400" size={40} />}
                    <p className="mt-3 font-semibold text-gray-800 dark:text-gray-100">{busy ? 'Vérification du fichier…' : 'Glissez le fichier ici ou'}</p>
                    {!busy && <button onClick={() => fileRef.current?.click()} className="mt-3 rounded-xl bg-blue-600 px-5 py-2.5 font-semibold text-white hover:bg-blue-700">Choisir un fichier (.xlsx ou .csv)</button>}
                    <ol className="mt-6 mx-auto max-w-xl text-left text-sm text-gray-500 list-decimal ps-5 space-y-1">
                        <li>Téléchargez le modèle et remplissez une ligne par élève (Prénom et Niveau obligatoires).</li>
                        <li>Matières (Soutien) et Langues (Communication) : les noms de Finance › Prix, séparés par des virgules (voir l&apos;onglet « Aide » du modèle).</li>
                        <li>Envoyez le fichier : rien n&apos;est enregistré avant votre confirmation.</li>
                    </ol>
                </div>
            )}

            {result && (
                <>
                    {done ? (
                        <div className="rounded-2xl border border-green-200 bg-green-50 p-5 flex flex-wrap items-center justify-between gap-3">
                            <p className="font-bold text-green-800 flex items-center gap-2"><CheckCircle2 /> {done.counts.imported} élève{done.counts.imported > 1 ? 's' : ''} importé{done.counts.imported > 1 ? 's' : ''}{done.counts.duplicate ? ` · ${done.counts.duplicate} déjà inscrit(s) ignoré(s)` : ''}{done.counts.error ? ` · ${done.counts.error} erreur(s)` : ''}</p>
                            <div className="flex gap-2">
                                <Link href="/admin/students" className="rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white">Voir les élèves</Link>
                                <button onClick={reset} className="rounded-xl border bg-white px-4 py-2 text-sm font-semibold text-gray-700 flex items-center gap-1"><RotateCcw size={15} /> Autre fichier</button>
                            </div>
                        </div>
                    ) : (
                        <div className="rounded-2xl border bg-white dark:bg-gray-800 p-5 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <p className="font-bold text-gray-900 dark:text-white">{fileName} · {preview!.counts.total} ligne{preview!.counts.total > 1 ? 's' : ''}</p>
                                <p className="text-sm text-gray-500"><b className="text-green-700">{preview!.counts.ok} prêt(s)</b> · {preview!.counts.duplicate} déjà inscrit(s) · <span className={preview!.counts.error ? 'text-red-600 font-semibold' : ''}>{preview!.counts.error} erreur(s)</span> — seules les lignes « Prêt » seront importées. Corrigez une ligne avec ✏️ ou retirez-la avec 🗑️.</p>
                                {missing.length > 0 && <p className="text-sm text-red-600 mt-1">Colonne(s) introuvable(s) : {missing.join(', ')}</p>}
                            </div>
                            <div className="flex gap-2">
                                <button onClick={reset} className="rounded-xl border px-4 py-2.5 text-sm font-semibold text-gray-700">Annuler</button>
                                <button onClick={runImport} disabled={busy || !preview!.counts.ok} className="rounded-xl bg-green-600 hover:bg-green-700 disabled:opacity-50 px-5 py-2.5 text-sm font-bold text-white flex items-center gap-2">
                                    {busy && <Loader2 size={16} className="animate-spin" />} Importer {preview!.counts.ok} élève{preview!.counts.ok > 1 ? 's' : ''}
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                        {(['all', 'ok', 'duplicate', 'error'] as const).map(f => (
                            <button key={f} onClick={() => setFilter(f)} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${filter === f ? 'bg-gray-900 text-white' : 'bg-white border text-gray-600'}`}>
                                {f === 'all' ? `Toutes (${result.counts.total})` : `${STATUS[f].label} (${result.report.filter(r => r.status === f).length})`}
                            </button>
                        ))}
                    </div>

                    <div className="overflow-x-auto rounded-2xl border bg-white dark:bg-gray-800">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 dark:bg-gray-900 text-left text-xs uppercase text-gray-500">
                                <tr><th className="p-3">Ligne</th><th className="p-3">Élève</th><th className="p-3">Niveau</th><th className="p-3">Matières / Langues (mensualité)</th><th className="p-3">Groupe</th><th className="p-3">Statut</th>{!done && <th className="p-3"></th>}</tr>
                            </thead>
                            <tbody className="divide-y dark:divide-gray-700">
                                {shown.map(r => {
                                    const st = STATUS[r.status];
                                    const idx = r.row - 2; // position in rows
                                    if (!done && editing === idx) {
                                        const f = (k: string, label: string, w = 'w-40') => (
                                            <label className="text-xs font-semibold text-gray-500">{label}
                                                <input value={draft[k] || ''} onChange={e => setDraft(d => ({ ...d, [k]: e.target.value }))} className={`mt-0.5 block ${w} rounded-lg border px-2 py-1.5 text-sm text-gray-900`} />
                                            </label>
                                        );
                                        return (
                                            <tr key={r.row} className="bg-blue-50/60">
                                                <td className="p-3 text-gray-400 align-top">{rows[idx]?._line}</td>
                                                <td colSpan={6} className="p-3">
                                                    <div className="flex flex-wrap gap-3 items-end">
                                                        {f('name', 'Prénom *')}{f('surname', 'Nom')}
                                                        <label className="text-xs font-semibold text-gray-500">Niveau *
                                                            <select value={draft.level || ''} onChange={e => setDraft(d => ({ ...d, level: e.target.value }))} className="mt-0.5 block w-32 rounded-lg border px-2 py-1.5 text-sm text-gray-900">
                                                                {!SCHOOL_LEVELS.some(l => l.label === draft.level) && <option value={draft.level || ''}>{draft.level || '—'}</option>}
                                                                {SCHOOL_LEVELS.map(l => <option key={l.key} value={l.label}>{l.label}</option>)}
                                                            </select>
                                                        </label>
                                                        {f('parentPhone', 'Téléphone parent', 'w-36')}{f('currentSchool', 'Établissement')}
                                                        {f('subjects', 'Matières (virgules)', 'w-56')}{f('languages', 'Langues (virgules)', 'w-40')}{f('group', 'Groupe')}
                                                        <button onClick={saveEdit} className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white">Valider</button>
                                                        <button onClick={() => setEditing(null)} className="rounded-lg border bg-white px-3 py-1.5 text-sm font-semibold text-gray-600">Annuler</button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    }
                                    return (
                                        <tr key={r.row} className={r.status === 'error' ? 'bg-red-50/40' : ''}>
                                            <td className="p-3 text-gray-400">{rows[idx]?._line || r.row}</td>
                                            <td className="p-3 font-semibold text-gray-900 dark:text-white">{r.name || '—'}</td>
                                            <td className="p-3">{levelName(r.level)}</td>
                                            <td className="p-3">{r.subjects.length ? r.subjects.map(s => `${s.label} (${s.price} DH)`).join(', ') : <span className="text-gray-400">—</span>}</td>
                                            <td className="p-3">{r.group || <span className="text-gray-400">—</span>}</td>
                                            <td className="p-3">
                                                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${r.studentId ? 'bg-green-600 text-white' : st.cls}`}><st.Icon size={12} />{r.studentId ? 'Importé' : st.label}</span>
                                                {[...r.errors, ...r.warnings].map((m, i) => <p key={i} className={`mt-1 text-xs ${r.errors.includes(m) ? 'text-red-600' : 'text-amber-700'}`}>{m}</p>)}
                                            </td>
                                            {!done && (
                                                <td className="p-3 whitespace-nowrap text-right">
                                                    <button onClick={() => startEdit(idx)} disabled={busy} title="Modifier" className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg"><Pencil size={15} /></button>
                                                    <button onClick={() => removeRow(idx)} disabled={busy} title="Retirer de l'import" className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"><Trash2 size={15} /></button>
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </div>
    );
}
