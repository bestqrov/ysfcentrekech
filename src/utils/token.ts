import crypto from 'crypto';

// Unguessable token used in public profile links (/profil/eleve?t=...).
export const newProfileToken = (): string => crypto.randomBytes(18).toString('base64url');
