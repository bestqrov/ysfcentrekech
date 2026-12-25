// Pay and identity details of teachers are for the admin only: removed from what
// a secretary receives (teachers list, and the teacher inside each group).
const PRIVATE = ['hourlyRate', 'paymentType', 'commission', 'cin', 'dob'];

const strip = (teacher: any) => {
    if (!teacher) return teacher;
    const out = { ...teacher };
    for (const k of PRIVATE) delete out[k];
    return out;
};

export const teachersFor = (role: string | undefined, teachers: any[]) => (role === 'SECRETARY' ? teachers.map(strip) : teachers);
export const groupFor = (role: string | undefined, group: any) => (role === 'SECRETARY' ? { ...group, teacher: strip(group.teacher) } : group);
