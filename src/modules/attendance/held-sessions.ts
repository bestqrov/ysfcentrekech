// A session of a monthly Présence sheet counts only if it took place, i.e. at
// least one student of the group was marked present for it. Weeks/sessions where
// nobody is marked (not held yet, holidays, group just created) are ignored.
export type SessionKey = `week${1 | 2 | 3 | 4 | 5}.${'s1' | 's2'}`;

export const heldSessions = (records: any): Set<string> => {
    const held = new Set<string>();
    for (const rec of Object.values(records || {}) as any[]) {
        for (let w = 1; w <= 5; w++) {
            const s = rec?.[`week${w}`];
            if (s?.s1) held.add(`week${w}.s1`);
            if (s?.s2) held.add(`week${w}.s2`);
        }
    }
    return held;
};

// Present / absent counts of one student in one sheet, over held sessions only
export const studentSessionCounts = (records: any, studentId: string) => {
    const held = heldSessions(records);
    const rec = records?.[studentId];
    let present = 0, absent = 0;
    if (!rec) return { present, absent, held };
    for (const key of held) {
        const [week, s] = key.split('.');
        if (rec[week]?.[s]) present++; else absent++;
    }
    return { present, absent, held };
};
