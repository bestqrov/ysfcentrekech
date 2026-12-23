// Weekly schedule helpers shared by the school timetable and the group form.
export const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
export const toMin = (t: string) => { const [h, m] = String(t || '').split(':').map(Number); return (h || 0) * 60 + (m || 0); };

export interface ScheduleGroup {
    id: string;
    name: string;
    subject?: string | null;
    level?: string | null;
    type?: string;
    room?: string | null;
    teacher?: { id: string; name: string } | null;
    formation?: { name: string } | null;
    timeSlots?: { day: string; startTime: string; endTime: string }[] | null;
    students?: any[];
}

export interface Session {
    key: string;
    group: ScheduleGroup;
    day: string;
    start: number;
    end: number;
    startTime: string;
    endTime: string;
}

export interface Conflict {
    kind: 'ROOM' | 'TEACHER';
    label: string;        // room name or teacher name
    day: string;
    a: Session;
    b: Session;
}

export const sessionsOf = (groups: ScheduleGroup[]): Session[] =>
    groups.flatMap(g => (Array.isArray(g.timeSlots) ? g.timeSlots : [])
        .filter(s => s?.day && s?.startTime && s?.endTime && toMin(s.endTime) > toMin(s.startTime))
        .map((s, i) => ({ key: `${g.id}-${i}`, group: g, day: s.day, start: toMin(s.startTime), end: toMin(s.endTime), startTime: s.startTime, endTime: s.endTime })));

const norm = (s?: string | null) => String(s || '').trim().toLowerCase();
const overlap = (a: Session, b: Session) => a.day === b.day && a.start < b.end && b.start < a.end;

// Same room or same teacher booked twice at the same time
export const findConflicts = (sessions: Session[]): Conflict[] => {
    const out: Conflict[] = [];
    for (let i = 0; i < sessions.length; i++) {
        for (let j = i + 1; j < sessions.length; j++) {
            const a = sessions[i], b = sessions[j];
            if (a.group.id === b.group.id || !overlap(a, b)) continue;
            if (a.group.room && norm(a.group.room) === norm(b.group.room)) out.push({ kind: 'ROOM', label: a.group.room!, day: a.day, a, b });
            if (a.group.teacher?.id && a.group.teacher.id === b.group.teacher?.id) out.push({ kind: 'TEACHER', label: a.group.teacher.name, day: a.day, a, b });
        }
    }
    return out;
};

// Conflicts a group being edited would create with the other groups
export const conflictsForGroup = (draft: ScheduleGroup, others: ScheduleGroup[]) =>
    findConflicts(sessionsOf([draft, ...others.filter(g => g.id !== draft.id)]))
        .filter(c => c.a.group.id === draft.id || c.b.group.id === draft.id);

export const describeConflict = (c: Conflict) =>
    `${c.kind === 'ROOM' ? 'Salle' : 'Professeur'} « ${c.label} » : ${c.day} ${c.a.startTime}–${c.a.endTime} (${c.a.group.name}) et ${c.b.startTime}–${c.b.endTime} (${c.b.group.name})`;
