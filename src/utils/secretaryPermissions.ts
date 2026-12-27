import prisma from '../config/database';

// Sections of the secretary dashboard an admin can open or close.
// Keep in sync with frontend/lib/secretaryPermissions.ts
export const SECRETARY_PERMISSIONS = [
    'pointage',
    'emploi-du-temps',
    'soutien-inscriptions',
    'communication-inscriptions',
    'mensualites',
    'eleves',
    'formation-inscrits',
    'formation-inscription',
    'recus',
] as const;

export type SecretaryPermission = (typeof SECRETARY_PERMISSIONS)[number];

// What a secretary gets when the admin never set anything (the menu she had before)
export const DEFAULT_SECRETARY_PERMISSIONS: SecretaryPermission[] = [
    'pointage',
    'emploi-du-temps',
    'soutien-inscriptions',
    'communication-inscriptions',
    'mensualites',
    'formation-inscrits',
    'formation-inscription',
    'recus',
];

export const effectivePermissions = (stored: unknown): SecretaryPermission[] =>
    Array.isArray(stored)
        ? stored.filter((p): p is SecretaryPermission => SECRETARY_PERMISSIONS.includes(p as any))
        : [...DEFAULT_SECRETARY_PERMISSIONS];

// Validates what the admin sent; throws on anything that is not a known section
export const sanitizePermissions = (input: unknown): SecretaryPermission[] => {
    if (!Array.isArray(input)) throw new Error('permissions must be a list');
    const unknown = input.filter((p) => !SECRETARY_PERMISSIONS.includes(p as any));
    if (unknown.length) throw new Error(`Unknown permissions: ${unknown.join(', ')}`);
    return Array.from(new Set(input as SecretaryPermission[]));
};

// Read from the database on each call so a change by the admin applies right away
// (the JWT would otherwise keep the old set until the next login).
export const getSecretaryPermissions = async (userId: string): Promise<SecretaryPermission[]> => {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { permissions: true } });
    return effectivePermissions(user?.permissions);
};
