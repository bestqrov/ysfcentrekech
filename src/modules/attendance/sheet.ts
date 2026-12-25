import { rootPrisma } from '../../config/database';
import { currentCentreId } from '../../config/tenant';

// Changes to a group's monthly sheet are written cell by cell inside the database:
// a card scanned while the admin has the sheet open, or two cards scanned at the
// same second, never erase each other.
export type SheetChange =
    | { studentId: string; week: string; session: string; present: boolean }
    | { studentId: string; observation: string };

const ID = /^[0-9a-f]{24}$/;
const WEEK = /^week[1-5]$/;

export const applySheetChanges = async (groupId: string, month: string, changes: SheetChange[]) => {
    const centreId = currentCentreId();
    if (!centreId || !ID.test(groupId)) throw new Error('Groupe invalide');
    const set: Record<string, any> = {};
    for (const c of changes) {
        // These become field paths: only the expected shapes are accepted
        if (!ID.test(String(c.studentId))) throw new Error('Élève invalide');
        if ('observation' in c) {
            set[`records.${c.studentId}.observation`] = String(c.observation ?? '').slice(0, 500);
        } else {
            if (!WEEK.test(String(c.week)) || !['s1', 's2'].includes(String(c.session))) throw new Error('Séance invalide');
            set[`records.${c.studentId}.${c.week}.${c.session}`] = !!c.present;
        }
    }
    if (!Object.keys(set).length) return;
    const now = { $date: new Date().toISOString() };
    const res: any = await rootPrisma.$runCommandRaw({
        update: 'group_attendance',
        updates: [{
            q: { centreId: { $oid: centreId }, groupId: { $oid: groupId }, month },
            u: { $set: { ...set, updatedAt: now }, $setOnInsert: { createdAt: now } },
            upsert: true,
        }],
    });
    if (res?.writeErrors?.length) throw new Error("Échec de l'enregistrement de la présence");
};
