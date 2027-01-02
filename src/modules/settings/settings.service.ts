import prisma, { rootPrisma } from '../../config/database';
import { currentCentreId, runForCentre } from '../../config/tenant';
import { defaultPrefix } from '../../utils/receiptNumber';
import { holidayCalendarInfo } from '../documents/centre-documents';

export interface UpdateSettingsData {
    schoolName?: string;
    receiptPrefix?: string | null;
    logo?: string | null;
    academicYear?: string;
    contactInfo?: string | null;
    director?: string | null;
    address?: string | null;
    city?: string | null;
    phone?: string | null;
    email?: string | null;
    holidays?: { label: string; start: string; end: string; type: 'SCHOOL' | 'NATIONAL' | 'RELIGIOUS' }[];
    theme?: { primary: string | null; sidebar: string | null; font: string | null };
}

const DEFAULT_SCHOOL_NAME = 'YOUMED Académie Privée';

export const getSettings = async () => {
    // Get the first (and only) settings record
    let settings = await prisma.settings.findFirst();

    // If no settings exist, create default settings
    if (!settings) {
        settings = await prisma.settings.create({
            data: {
                schoolName: DEFAULT_SCHOOL_NAME,
                academicYear: '2025-2026',
            },
        });
    }

    return settings;
};

// Public school profile (shown on login page, receipts, documents...).
export const getPublicProfile = async (): Promise<any> => {
    // Not logged in (login page): show the first centre, the platform's own school
    if (!currentCentreId()) {
        const first = await rootPrisma.centre.findFirst({ orderBy: { createdAt: 'asc' }, select: { id: true } });
        if (first) return runForCentre(first.id, getPublicProfile);
    }
    const s = await getSettings();
    return {
        schoolName: s.schoolName,
        receiptPrefix: s.receiptPrefix || defaultPrefix(s.schoolName),
        logo: s.logo,
        director: s.director,
        address: s.address,
        city: s.city,
        phone: s.phone,
        email: s.email,
        academicYear: s.academicYear,
        holidays: Array.isArray(s.holidays) ? s.holidays : [],
        holidayCalendar: await holidayCalendarInfo(),
        theme: s.theme || null,
    };
};

// Without login (sign-in page): the name, the logo and the colours only
export const getVisitorProfile = async () => {
    const { schoolName, logo, theme } = await getPublicProfile();
    return { schoolName, logo, theme };
};

export const updateSettings = async (data: UpdateSettingsData) => {
    const settings = await getSettings();
    return prisma.settings.update({
        where: { id: settings.id },
        data,
    });
};
