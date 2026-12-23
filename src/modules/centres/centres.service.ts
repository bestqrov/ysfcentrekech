import { Prisma } from '@prisma/client';
import { rootPrisma } from '../../config/database';
import { hashPassword } from '../../utils/bcrypt';

export const TRIAL_DAYS = 30;

// Account limits per plan (a centre's own `limits` field overrides them)
export const PLAN_LIMITS: Record<string, { ADMIN: number; SECRETARY: number; TEACHER: number; STUDENT: number }> = {
    TRIAL: { ADMIN: 1, SECRETARY: 1, TEACHER: 5, STUDENT: 50 },
    STARTER: { ADMIN: 1, SECRETARY: 2, TEACHER: 15, STUDENT: 200 },
    PRO: { ADMIN: 3, SECRETARY: 3, TEACHER: 50, STUDENT: 1000 },
};

export type LimitKind = keyof (typeof PLAN_LIMITS)['PRO'];

export const limitsOf = (centre: { plan: string; limits: Prisma.JsonValue | null }) => ({
    ...(PLAN_LIMITS[centre.plan] || PLAN_LIMITS.TRIAL),
    ...((centre.limits as Record<string, number> | null) || {}),
});

// A centre can still work (write) when it is active, or in a trial that has not ended
export const centreAccess = (centre: { status: string; trialEndsAt: Date | null } | null) => {
    if (!centre) return { ok: false, reason: 'Centre introuvable' };
    if (centre.status === 'SUSPENDED') return { ok: false, reason: 'Compte suspendu. Contactez le support.' };
    if (centre.status === 'TRIAL' && centre.trialEndsAt && centre.trialEndsAt < new Date()) {
        return { ok: false, reason: "Période d'essai terminée. Contactez-nous pour activer votre abonnement." };
    }
    return { ok: true, reason: '' };
};

// Cached centre lookups (auth runs on every request)
const cache = new Map<string, { at: number; centre: any }>();
export const getCentre = async (id: string) => {
    const hit = cache.get(id);
    if (hit && Date.now() - hit.at < 60_000) return hit.centre;
    const centre = await rootPrisma.centre.findUnique({ where: { id } });
    cache.set(id, { at: Date.now(), centre });
    return centre;
};
export const forgetCentre = (id: string) => cache.delete(id);

// ---------------------------------------------------------------------------
// Startup: before multi-centre, the database held one school (YouMed). Create
// its centre once and attach every record that has no centre yet to it.
// Runs at each start (cheap: only touches documents without centreId).
// ---------------------------------------------------------------------------
export const ensureDefaultCentre = async () => {
    let centre = await rootPrisma.centre.findFirst({ orderBy: { createdAt: 'asc' } });
    if (!centre) {
        const settings = await rootPrisma.settings.findFirst();
        centre = await rootPrisma.centre.create({
            data: { name: settings?.schoolName || 'YOUMED Académie Privée', status: 'ACTIVE', plan: 'PRO', phone: settings?.phone, city: settings?.city },
        });
        console.log(`🏫 Default centre created: ${centre.name} (${centre.id})`);
    }

    const collections = Prisma.dmmf.datamodel.models
        .filter(m => m.name !== 'Centre' && m.fields.some(f => f.name === 'centreId'))
        .map(m => m.dbName || m.name);
    let total = 0;
    for (const collection of collections) {
        const res: any = await rootPrisma.$runCommandRaw({
            update: collection,
            updates: [{ q: { centreId: { $exists: false } }, u: { $set: { centreId: { $oid: centre.id } } }, multi: true }],
        });
        total += Number(res?.nModified || 0);
    }
    if (total) console.log(`🏫 ${total} records attached to centre ${centre.name}`);
    return centre;
};

// ---------------------------------------------------------------------------
// Self sign-up: a new centre on a free trial with its first admin account
// ---------------------------------------------------------------------------
export interface SignupInput {
    centreName: string;
    name: string;
    email: string;
    password: string;
    phone?: string;
    city?: string;
}

export class SignupError extends Error {}

export const signupCentre = async (input: SignupInput) => {
    const centreName = String(input.centreName || '').trim();
    const name = String(input.name || '').trim();
    const email = String(input.email || '').trim().toLowerCase();
    const password = String(input.password || '');
    if (centreName.length < 2) throw new SignupError('Nom du centre requis');
    if (name.length < 2) throw new SignupError('Votre nom est requis');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new SignupError('Email invalide');
    if (password.length < 8) throw new SignupError('Mot de passe : 8 caractères minimum');
    if (await rootPrisma.user.findUnique({ where: { email } })) throw new SignupError('Cet email est déjà utilisé');

    const trialEndsAt = new Date(Date.now() + TRIAL_DAYS * 24 * 3600 * 1000);
    const centre = await rootPrisma.centre.create({
        data: { name: centreName, status: 'TRIAL', plan: 'TRIAL', trialEndsAt, phone: input.phone?.trim() || null, city: input.city?.trim() || null },
    });
    const now = new Date();
    const year = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
    await rootPrisma.settings.create({
        data: { centreId: centre.id, schoolName: centreName, academicYear: `${year}-${year + 1}`, phone: input.phone?.trim() || null, city: input.city?.trim() || null, email },
    });
    const user = await rootPrisma.user.create({
        data: { centreId: centre.id, name, email, password: await hashPassword(password), role: 'ADMIN' },
    });
    return { centre, user };
};

// What the app shows about the current centre: trial days left and access only
// (plan and limits stay internal — pricing is handled with each client directly)
export const centreSummary = async (centreId: string) => {
    const centre = await getCentre(centreId);
    if (!centre) return null;
    const daysLeft = centre.status === 'TRIAL' && centre.trialEndsAt
        ? Math.max(0, Math.ceil((new Date(centre.trialEndsAt).getTime() - Date.now()) / 86_400_000))
        : null;
    return {
        id: centre.id,
        name: centre.name,
        status: centre.status,
        trialEndsAt: centre.trialEndsAt,
        daysLeft,
        access: centreAccess(centre),
    };
};
