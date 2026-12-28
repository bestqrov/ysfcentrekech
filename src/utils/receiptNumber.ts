import prisma, { rootPrisma } from '../config/database';
import { currentCentreId } from '../config/tenant';

// Receipt numbers: "YMA ST 01/12/2026" for soutien, "YMA FP 01/12/2026" for trainings,
// "YMA COM 01/12/2026" for Communication (languages), "YMA MX 01/12/2026" for a registration
// with both (Reçu mixte), "YMA AT 01/12/2026" for a training certificate (attestation):
// centre prefix, series, number / month / year. Each series counts on its own and starts
// again at 01 every year (the month only says when the receipt was made). The increment
// is done by the database, so two receipts made at the same moment never share a number.
export type ReceiptType = 'SOUTIEN' | 'FORMATION' | 'COMMUNICATION' | 'MIXTE' | 'CERTIFICATE';
const SERIES: Record<ReceiptType, string> = { SOUTIEN: 'ST', FORMATION: 'FP', COMMUNICATION: 'COM', MIXTE: 'MX', CERTIFICATE: 'AT' };
// Counter of each series in Centre.receiptSeries (Communication keeps its first key "CM",
// so its numbering goes on after the rename to COM)
const COUNTER: Record<ReceiptType, string> = { SOUTIEN: 'ST', FORMATION: 'FP', COMMUNICATION: 'CM', MIXTE: 'MX', CERTIFICATE: 'AT' };

export const cleanPrefix = (value: unknown): string | null =>
    String(value ?? '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 8) || null;

// Until the centre chooses one: YMA for YouMed, otherwise the initials of its name
export const defaultPrefix = (schoolName: string): string => {
    const name = schoolName.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (/you\s*med/i.test(name)) return 'YMA';
    const initials = name.split(/[^A-Za-z0-9]+/).filter(Boolean).map(w => w[0]).join('');
    return cleanPrefix(initials.slice(0, 4)) || 'REC';
};

const pad = (n: number) => String(n).padStart(2, '0');

export const nextReceiptRef = async (type: ReceiptType, now = new Date()): Promise<string | null> => {
    const centreId = currentCentreId();
    if (!centreId) return null;
    const key = `${COUNTER[type]}_${now.getFullYear()}`;
    const [res, settings] = await Promise.all([
        rootPrisma.$runCommandRaw({
            findAndModify: 'centres',
            query: { _id: { $oid: centreId } },
            update: { $inc: { [`receiptSeries.${key}`]: 1 } },
            new: true,
            fields: { receiptSeries: 1 },
        }) as Promise<any>,
        prisma.settings.findFirst({ select: { receiptPrefix: true, schoolName: true } }),
    ]);
    const seq = Number(res?.value?.receiptSeries?.[key]);
    if (!(seq > 0)) return null;
    const prefix = settings?.receiptPrefix || defaultPrefix(settings?.schoolName || 'YOUMED');
    return `${prefix} ${SERIES[type]} ${pad(seq)}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`;
};
