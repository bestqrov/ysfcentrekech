import crypto from 'crypto';
import { env } from '../config/env';

// Student and teacher photos are stored in the database (base64), but never travel inside
// API responses: a list of 1000 students would weigh ~50 MB. Responses carry a
// signed link instead (/api/photos/...), served by our own server with a
// long browser cache — the photos never leave our infrastructure (CNDP).

export const sign = (id: string, version: string) =>
    crypto.createHmac('sha256', env.JWT_SECRET).update(`photo:${id}:${version}`).digest('base64url').slice(0, 22);

export const verifyPhotoSignature = (id: string, version: string, sig: string) => {
    const expected = sign(id, version);
    return sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
};

// Same link shape for students and teachers (the id tells which one)
export const photoUrl = (id: string, version: string) =>
    `/api/photos/p/${id}/${encodeURIComponent(version)}?k=${sign(id, version)}`;

export const photoVersionOf = (dataUrl: string) =>
    crypto.createHash('sha1').update(dataUrl).digest('hex').slice(0, 12);

export const isDataUrl = (v: unknown): v is string => typeof v === 'string' && v.startsWith('data:');

export const decodeDataUrl = (dataUrl: string) => {
    const m = /^data:([\w/+.-]+);base64,(.*)$/s.exec(dataUrl);
    return m ? { mimeType: m[1], buffer: Buffer.from(m[2], 'base64') } : null;
};

// The only pictures accepted: an SVG or a web page would run in the reader's browser
export const PICTURE = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/]+=*$/;
const MAX_PICTURE = 7_000_000; // characters, about 5 MB

// Incoming writes: keep photoVersion in sync, and ignore a photo field that is
// just the link sent back by an edit form (it would overwrite the real photo).
export const preparePhotoWrite = (data: any) => {
    if (!data || typeof data !== 'object' || !('photo' in data)) return data;
    const photo = data.photo;
    if (photo === undefined) return data;
    if (photo === null || photo === '') return { ...data, photo: null, photoVersion: null };
    if (isDataUrl(photo) && (photo.length > MAX_PICTURE || !PICTURE.test(photo))) throw new Error('Photo invalide (PNG, JPG ou WebP, 5 Mo maximum)');
    if (isDataUrl(photo)) return { ...data, photoVersion: photoVersionOf(photo) };
    const { photo: _ignored, ...rest } = data; // a URL / anything else: keep the stored photo
    return rest;
};

// Outgoing results: every student object gets `photo` = signed link (or null)
// and loses photoVersion. Walks nested includes (payments → student, groups → students…).
export const rewritePhotos = (value: any, seen = new WeakSet()): any => {
    if (!value || typeof value !== 'object' || value instanceof Date || Buffer.isBuffer(value)) return value;
    if (seen.has(value)) return value;
    seen.add(value);
    if (Array.isArray(value)) { value.forEach(v => rewritePhotos(v, seen)); return value; }
    if (typeof value.id === 'string' && ('photoVersion' in value || isDataUrl(value.photo))) {
        const version = value.photoVersion || (isDataUrl(value.photo) ? photoVersionOf(value.photo) : null);
        value.photo = version ? photoUrl(value.id, version) : null;
        delete value.photoVersion;
    }
    for (const k of Object.keys(value)) rewritePhotos(value[k], seen);
    return value;
};

// The signed link added to a student loaded through the app's Prisma client
// (the generated types don't know about it since `photo` is omitted)
export const photoLinkOf = (student: object): string | null => (student as { photo?: string | null }).photo ?? null;
