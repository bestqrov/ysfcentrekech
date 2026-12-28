'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import SchoolLogo from '@/components/SchoolLogo';
import Link from 'next/link';
import { CheckCircle2, ChevronDown, MessageCircle, Printer, ScanLine, Search, UserPlus, Wallet } from 'lucide-react';
import UpcomingHolidaysCard from '@/components/UpcomingHolidaysCard';
import NewPaymentModal from '@/components/mensualite/NewPaymentModal';
import { byMonth, fullName, PayStudentModal, reminderText } from '@/components/mensualite/UnpaidList';
import { useSchoolProfile } from '@/hooks/useSchoolProfile';
import { formatMonth } from '@/lib/academicMonths';
import { dh } from '@/lib/installments';
import { printSoutienReceipt } from '@/lib/printSoutienReceipt';
import { receiptNumberOf } from '@/lib/receiptNumber';
import { DAYS, ScheduleGroup, sessionsOf } from '@/lib/scheduleConflicts';
import { hasPermission } from '@/lib/secretaryPermissions';
import { groupsService } from '@/lib/services/groups';
import { getInscriptionAnalytics, InscriptionAnalytics } from '@/lib/services/inscriptions';
import { getStudents } from '@/lib/services/students';
import { getTodayReceipts, TodayReceipt } from '@/lib/services/todayPayments';
import { tuitionsService, UnpaidStudent } from '@/lib/services/tuitions';
import { waLink } from '@/lib/whatsapp';
import useAuthStore from '@/store/useAuthStore';

const CARD = 'bg-white rounded-2xl border border-gray-200 p-5 phone:p-4';
const LINK = 'text-sm font-semibold text-blue-700 hover:underline whitespace-nowrap';
const ICON_BUTTON = 'w-10 h-10 shrink-0 flex items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-50';

const plain = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const METHODS: Record<string, string> = { CASH: 'Cash', CHECK: 'Check', TRANSFER: 'Virement' };

function CardTitle({ title, count, href, link }: { title: string; count?: string; href?: string; link?: string }) {
    return (
        <div className="flex items-center justify-between gap-3 mb-2">
            <h2 className="text-lg font-bold text-gray-900">{title} {count && <span className="font-medium text-gray-500">{count}</span>}</h2>
            {href && <Link href={href} className={LINK}>{link}</Link>}
        </div>
    );
}

const Note = ({ children, error }: { children: React.ReactNode; error?: boolean }) =>
    <p className={`py-6 text-center text-sm ${error ? 'text-red-600' : 'text-gray-500'}`}>{children}</p>;

// Finds a student by name, phone or CIN. The list is only loaded when the field is used.
function StudentSearch({ unpaid, canPay, canOpen, onPay }: {
    unpaid: UnpaidStudent[]; canPay: boolean; canOpen: boolean; onPay: (s: UnpaidStudent) => void;
}) {
    const [students, setStudents] = useState<any[] | null>(null);
    const [error, setError] = useState(false);
    const [query, setQuery] = useState('');

    const load = () => {
        if (students) return;
        setError(false);
        getStudents().then(setStudents).catch(() => setError(true));
    };

    const q = plain(query.trim());
    const found = q.length < 2 ? [] : (students || [])
        .filter(s => plain(`${s.name} ${s.surname} ${s.name} ${s.phone || ''} ${s.parentPhone || ''} ${s.cin || ''}`).includes(q))
        .slice(0, 6);

    return (
        <div className="relative w-full lg:w-96" onKeyDown={e => { if (e.key === 'Escape') setQuery(''); }}>
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
                value={query} onChange={e => { setQuery(e.target.value); load(); }} onFocus={load}
                aria-label="Chercher un élève" placeholder="Nom, téléphone ou CIN d'un élève"
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 bg-white text-gray-900 placeholder:text-gray-500"
            />
            {q.length >= 2 && (
                <div className="absolute z-20 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-lg divide-y divide-gray-100">
                    {error ? <Note error>Impossible de charger les élèves</Note>
                        : !students ? <Note>Chargement...</Note>
                            : !found.length ? <Note>Aucun élève trouvé</Note>
                                : found.map(s => {
                                    const debt = unpaid.find(u => u.studentId === s.id);
                                    return (
                                        <div key={s.id} className="flex items-center gap-3 px-4 py-2.5">
                                            <div className="flex-1 min-w-0">
                                                <p className="font-semibold text-gray-900 truncate">{s.name} {s.surname === '.' ? '' : s.surname}</p>
                                                <p className="text-sm text-gray-500">{debt ? `Reste ${dh(debt.totalDue)}` : s.phone || s.parentPhone || 'Pas de téléphone'}</p>
                                            </div>
                                            {canPay && debt && <button onClick={() => { setQuery(''); onPay(debt); }} className={LINK}>Encaisser</button>}
                                            {canOpen && <Link href={`/secretary/students?dept=ALL&q=${encodeURIComponent(s.name)}`} className={LINK}>Fiche</Link>}
                                        </div>
                                    );
                                })}
                </div>
            )}
        </div>
    );
}

// "Nouvelle inscription": straight to the form, or a choice when several departments are open to her
function NewInscription({ options }: { options: { label: string; href: string }[] }) {
    const [open, setOpen] = useState(false);
    const cls = 'w-full h-full flex items-center gap-3 px-4 py-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-left phone:text-sm';
    if (options.length === 1) return <Link href={options[0].href} className={cls}><UserPlus size={22} className="shrink-0" /> Nouvelle inscription</Link>;
    return (
        <div className="relative" onKeyDown={e => { if (e.key === 'Escape') setOpen(false); }}>
            <button onClick={() => setOpen(o => !o)} aria-expanded={open} className={cls}>
                <UserPlus size={22} className="shrink-0" /> <span className="flex-1">Nouvelle inscription</span>
                <ChevronDown size={18} className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
            {open && (
                <>
                    <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
                    <div className="absolute z-20 mt-1 w-full min-w-[210px] bg-white border border-gray-200 rounded-xl shadow-lg py-1">
                        {options.map(o => <Link key={o.href} href={o.href} className="block px-4 py-3 font-medium text-gray-800 hover:bg-gray-50">{o.label}</Link>)}
                    </div>
                </>
            )}
        </div>
    );
}

function Revenue({ data, error }: { data: InscriptionAnalytics | null; error: boolean }) {
    const r = data?.receivedToday;
    const parts = r ? [
        { label: 'Soutien', amount: r.soutien, color: 'bg-teal-300' },
        { label: 'Communication', amount: r.communication || 0, color: 'bg-sky-300' },
        { label: 'Formation', amount: r.formation, color: 'bg-orange-300' },
        ...(r.other ? [{ label: 'Autre', amount: r.other, color: 'bg-slate-300' }] : []),
    ] : [];
    return (
        <section className="order-1 rounded-2xl p-5 phone:p-4 bg-[#14332d] text-white">
            <h2 className="text-[#b6d3ca]">Recette du jour</h2>
            {!r ? <p className="py-8 text-center text-sm">{error ? 'Impossible de charger la recette' : 'Chargement...'}</p> : (
                <>
                    <p className="text-4xl font-bold mt-1 mb-4">{dh(r.total)}</p>
                    {r.total > 0 && (
                        <div className="flex gap-1 h-2.5 mb-3">
                            {parts.filter(p => p.amount > 0).map(p => <span key={p.label} className={`rounded ${p.color}`} style={{ flexGrow: p.amount, flexBasis: 0 }} />)}
                        </div>
                    )}
                    {parts.map(p => (
                        <p key={p.label} className="flex items-center gap-2 py-1 text-sm">
                            <span className={`w-2.5 h-2.5 rounded-sm ${p.color}`} /> <span className="flex-1">{p.label}</span> <b>{dh(p.amount)}</b>
                        </p>
                    ))}
                    <p className="flex justify-between gap-3 mt-3 pt-3 border-t border-[#2f5a50] text-sm">
                        <span className="text-[#b6d3ca]">Inscriptions</span>
                        <span><b>{data!.daily.count}</b> aujourd&apos;hui, <b>{data!.monthly.count}</b> ce mois</span>
                    </p>
                </>
            )}
        </section>
    );
}

function TodaySessions() {
    const [groups, setGroups] = useState<ScheduleGroup[] | null>(null);
    const [error, setError] = useState(false);
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        groupsService.getAll().then(g => setGroups(g || [])).catch(() => setError(true));
        const timer = setInterval(() => setNow(new Date()), 60_000); // moves "En cours" along
        return () => clearInterval(timer);
    }, []);

    const day = DAYS[(now.getDay() + 6) % 7];
    const minute = now.getHours() * 60 + now.getMinutes();
    const sessions = useMemo(() => sessionsOf(groups || []).filter(s => s.day === day).sort((a, b) => a.start - b.start), [groups, day]);

    return (
        <section className={`order-3 ${CARD}`}>
            <CardTitle title="Séances du jour" href="/secretary/emploi-du-temps" link="Emploi du temps" />
            {error ? <Note error>Impossible de charger les séances</Note> : !groups ? <Note>Chargement...</Note>
                : !sessions.length ? <Note>Aucune séance aujourd&apos;hui</Note> : (
                    <div className="max-h-96 overflow-y-auto -mx-2">
                        {sessions.map(s => {
                            const done = s.end <= minute, current = !done && s.start <= minute;
                            return (
                                <div key={s.key} className={`flex gap-3 px-3 py-2.5 rounded-xl ${current ? 'bg-blue-50' : ''}`}>
                                    <p className="w-12 shrink-0 text-sm text-gray-500"><b className={`block ${done ? '' : 'text-gray-900'}`}>{s.startTime}</b>{s.endTime}</p>
                                    <div className="flex-1 min-w-0">
                                        <p className={`font-semibold ${done ? 'text-gray-500' : 'text-gray-900'}`}>{s.group.name}</p>
                                        <p className="text-sm text-gray-500">{[s.group.room, s.group.teacher?.name].filter(Boolean).join(' · ') || 'Salle et prof non définis'}</p>
                                    </div>
                                    {(done || current) && <span className={`shrink-0 text-sm font-semibold ${current ? 'text-blue-700' : 'text-gray-500'}`}>{current ? 'En cours' : 'Terminée'}</span>}
                                </div>
                            );
                        })}
                    </div>
                )}
        </section>
    );
}

// Secretary home page: what she has to do today. Each block follows the sections the admin opened for her.
export default function SecretaryDashboard() {
    const user = useAuthStore(state => state.user);
    const { profile } = useSchoolProfile();
    const can = (key: string) => hasPermission(user?.permissions, key);
    const canPay = can('mensualites'), canOpen = can('eleves'), canReceipts = can('recus') || canPay;

    const [analytics, setAnalytics] = useState<InscriptionAnalytics | null>(null);
    const [unpaid, setUnpaid] = useState<UnpaidStudent[] | null>(null);
    const [receipts, setReceipts] = useState<TodayReceipt[] | null>(null);
    const [failed, setFailed] = useState({ analytics: false, unpaid: false, receipts: false });
    const [paying, setPaying] = useState<UnpaidStudent | null>(null);
    const [newPayment, setNewPayment] = useState(false);

    const load = useCallback(() => {
        const fail = (key: 'analytics' | 'unpaid' | 'receipts') => (bad: boolean) => setFailed(f => ({ ...f, [key]: bad }));
        getInscriptionAnalytics().then(d => { setAnalytics(d); fail('analytics')(false); }).catch(() => fail('analytics')(true));
        if (canPay) tuitionsService.getUnpaid().then(d => { setUnpaid(d); fail('unpaid')(false); }).catch(() => fail('unpaid')(true));
        if (canReceipts) getTodayReceipts().then(d => { setReceipts(d); fail('receipts')(false); }).catch(() => fail('receipts')(true));
    }, [canPay, canReceipts]);
    useEffect(() => { load(); }, [load]);

    const reminded = (id: string) => {
        tuitionsService.markReminded(id)
            .then(({ lastReminderAt }) => setUnpaid(list => list && list.map(s => (s.studentId === id ? { ...s, lastReminderAt } : s))))
            .catch(() => { /* the message is open anyway */ });
    };

    const print = (r: TodayReceipt) => printSoutienReceipt({
        receiptTitle: 'Reçu de Paiement',
        receiptNumber: receiptNumberOf(r),
        date: r.date,
        issuedTo: r.studentName,
        paymentMethod: METHODS[r.method.toUpperCase()] || r.method,
        items: r.items,
        totalAmount: r.amount,
    }, { schoolName: profile.schoolName, address: profile.address, city: profile.city, phone: profile.phone, logo: profile.logo }, 'a5');

    const inscriptions = [
        { key: 'soutien-inscriptions', label: 'Soutien scolaire', href: '/secretary/inscriptions' },
        { key: 'communication-inscriptions', label: 'Communication', href: '/secretary/communication/inscription' },
        { key: 'formation-inscription', label: 'Formation Pro', href: '/secretary/formation-pro/inscription' },
    ].filter(o => can(o.key));
    const action = 'flex items-center gap-3 px-4 py-4 rounded-xl bg-white border border-gray-200 hover:border-blue-400 text-gray-900 font-semibold text-left phone:text-sm';
    const icon = 'shrink-0 text-blue-600';

    return (
        <div className="space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                    <SchoolLogo src={profile.logo} name={profile.schoolName} />
                    <div className="min-w-0">
                        <h1 className="text-2xl font-bold text-gray-900">Bonjour {`${user?.name || ''} ${user?.surname || ''}`.trim()}</h1>
                        <p className="text-gray-600 first-letter:uppercase">{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
                    </div>
                </div>
                {(canPay || canOpen) && <StudentSearch unpaid={unpaid || []} canPay={canPay} canOpen={canOpen} onPay={setPaying} />}
            </div>

            <div className="grid grid-cols-2 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none gap-3">
                {inscriptions.length > 0 && <NewInscription options={inscriptions} />}
                {canPay && <button onClick={() => setNewPayment(true)} className={action}><Wallet size={22} className={icon} /> Encaisser</button>}
                {can('pointage') && <Link href="/secretary/pointage" className={action}><ScanLine size={22} className={icon} /> Scanner une carte</Link>}
                {can('recus') && <Link href="/secretary/recus" className={action}><Printer size={22} className={icon} /> Imprimer un reçu</Link>}
            </div>

            {/* One column on small screens (order-*), two on large ones */}
            <div className="flex flex-col lg:flex-row lg:items-start gap-5">
                {(canPay || canReceipts) && (
                    <div className="contents lg:flex lg:flex-col lg:gap-5 lg:flex-[1.65] lg:min-w-0">
                        {canPay && (
                            <section className={`order-2 ${CARD}`}>
                                <CardTitle title="À encaisser" count={unpaid?.length ? `${unpaid.length} élève${unpaid.length > 1 ? 's' : ''}` : ''} href="/secretary/impayes" link="Voir les impayés" />
                                {failed.unpaid ? <Note error>Impossible de charger les impayés</Note> : !unpaid ? <Note>Chargement...</Note>
                                    : !unpaid.length ? <Note><CheckCircle2 size={30} className="mx-auto mb-2 text-green-600" />Tout est réglé</Note>
                                        : unpaid.slice(0, 5).map(s => {
                                            const link = waLink(s.phone, reminderText(s, profile.schoolName));
                                            return (
                                                <div key={s.studentId} className="flex items-center gap-3 phone:flex-wrap py-3 border-t border-gray-100">
                                                    <div className="flex-1 min-w-0 phone:basis-3/5">
                                                        <p className="font-semibold text-gray-900">{fullName(s)}</p>
                                                        <p className="text-sm text-gray-500">
                                                            {Array.from(new Set(s.lines.map(l => l.subject))).join(', ')} · {byMonth(s.lines).map(m => formatMonth(m.month)).join(', ')}
                                                        </p>
                                                        {s.lastReminderAt && <p className="text-sm text-gray-500">Rappel le {new Date(s.lastReminderAt).toLocaleDateString('fr-FR')}</p>}
                                                    </div>
                                                    <b className="whitespace-nowrap text-gray-900">{dh(s.totalDue)}</b>
                                                    <button onClick={() => setPaying(s)} className="h-10 px-3.5 phone:flex-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-sm font-semibold">Encaisser</button>
                                                    {link ? (
                                                        <a href={link} target="_blank" rel="noopener noreferrer" onClick={() => reminded(s.studentId)}
                                                            title="Rappeler par WhatsApp" aria-label={`Rappeler ${fullName(s)} par WhatsApp`} className={`${ICON_BUTTON} text-green-700`}><MessageCircle size={18} /></a>
                                                    ) : <span title="Pas de téléphone" className={`${ICON_BUTTON} text-gray-300 hover:bg-white`}><MessageCircle size={18} /></span>}
                                                </div>
                                            );
                                        })}
                            </section>
                        )}
                        {canReceipts && (
                            <section className={`order-4 ${CARD}`}>
                                <CardTitle title="Derniers encaissements" href={can('recus') ? '/secretary/recus' : undefined} link="Tous les reçus" />
                                {failed.receipts ? <Note error>Impossible de charger les encaissements</Note> : !receipts ? <Note>Chargement...</Note>
                                    : !receipts.length ? <Note>Aucun encaissement aujourd&apos;hui</Note>
                                        : receipts.slice(0, 6).map(r => (
                                            <div key={r.id} className="flex items-center gap-3 py-3 border-t border-gray-100">
                                                <span className="w-11 shrink-0 text-sm text-gray-500">{new Date(r.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-semibold text-gray-900">{r.studentName}</p>
                                                    <p className="text-sm text-gray-500 line-clamp-2">{r.items.map(i => i.description).join(', ')}</p>
                                                </div>
                                                <b className="whitespace-nowrap text-gray-900">{dh(r.amount)}</b>
                                                <button onClick={() => print(r)} title="Imprimer le reçu" aria-label={`Imprimer le reçu de ${r.studentName}`} className={`${ICON_BUTTON} text-gray-600`}><Printer size={17} /></button>
                                            </div>
                                        ))}
                            </section>
                        )}
                    </div>
                )}
                <div className="contents lg:flex lg:flex-col lg:gap-5 lg:flex-1 lg:min-w-0">
                    <Revenue data={analytics} error={failed.analytics} />
                    {can('emploi-du-temps') && <TodaySessions />}
                    <div className="order-5"><UpcomingHolidaysCard initial={1} /></div>
                </div>
            </div>

            {paying && <PayStudentModal student={paying} onClose={() => { setPaying(null); load(); }} />}
            <div className="!mt-0"><NewPaymentModal open={newPayment} onClose={() => { setNewPayment(false); load(); }} /></div>
        </div>
    );
}
