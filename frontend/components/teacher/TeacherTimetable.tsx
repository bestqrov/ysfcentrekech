'use client';

import { CalendarDays, MapPin } from 'lucide-react';
import { TSpace } from './types';

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const toMin = (t: string) => { const [h, m] = String(t).split(':').map(Number); return (h || 0) * 60 + (m || 0); };

// The teacher's week: every session of his groups, day by day; today first
export default function TeacherTimetable({ space }: { space: TSpace }) {
    const now = new Date();
    const today = DAYS[(now.getDay() + 6) % 7];
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const slots = space.groups.flatMap(g => (g.timeSlots || [])
        .filter((s: any) => s?.day && s?.startTime && s?.endTime)
        .map((s: any) => ({ ...s, group: g.name, subject: g.subject, room: s.room || g.room, students: g.students.length })));
    const order = [...DAYS.slice(DAYS.indexOf(today)), ...DAYS.slice(0, DAYS.indexOf(today))];
    const days = order.map(day => ({ day, slots: slots.filter(s => s.day === day).sort((a, b) => toMin(a.startTime) - toMin(b.startTime)) })).filter(d => d.slots.length);
    const total = slots.reduce((m, s) => m + Math.max(0, toMin(s.endTime) - toMin(s.startTime)), 0);

    if (!slots.length) return <p className="rounded-2xl bg-white border p-5 text-sm text-gray-500">Aucun horaire n&apos;est encore défini pour vos groupes.</p>;

    return (
        <div className="space-y-4">
            <div className="rounded-2xl bg-white border p-4 flex items-center gap-3">
                <CalendarDays className="text-sky-600" size={22} />
                <p className="text-sm text-gray-700"><b>{slots.length}</b> séance{slots.length > 1 ? 's' : ''} par semaine · <b>{Math.floor(total / 60)}h{String(total % 60).padStart(2, '0')}</b> de cours</p>
            </div>
            {days.map(({ day, slots }) => (
                <section key={day}>
                    <p className={`mb-2 text-sm font-bold ${day === today ? 'text-sky-700' : 'text-gray-500'}`}>{day === today ? `Aujourd'hui · ${day}` : day}</p>
                    <div className="space-y-2">
                        {slots.map((s, i) => {
                            const live = day === today && nowMin >= toMin(s.startTime) - 45 && nowMin <= toMin(s.endTime);
                            const past = day === today && nowMin > toMin(s.endTime);
                            return (
                                <div key={i} className={`rounded-2xl border p-3 flex items-center gap-3 ${live ? 'border-sky-400 bg-sky-50' : 'bg-white'} ${past ? 'opacity-50' : ''}`}>
                                    <div className="text-center w-16 shrink-0">
                                        <p className="font-black text-gray-900">{s.startTime}</p>
                                        <p className="text-xs text-gray-500">{s.endTime}</p>
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="font-bold text-gray-900 truncate">{s.subject}</p>
                                        <p className="text-xs text-gray-500 truncate">{s.group} · {s.students} élève{s.students > 1 ? 's' : ''}</p>
                                    </div>
                                    {s.room && <span className="text-xs font-semibold text-gray-600 flex items-center gap-1 shrink-0"><MapPin size={14} />{s.room}</span>}
                                    {live && <span className="text-[11px] font-bold text-white bg-sky-600 rounded-full px-2 py-0.5 shrink-0">En cours</span>}
                                </div>
                            );
                        })}
                    </div>
                </section>
            ))}
        </div>
    );
}
