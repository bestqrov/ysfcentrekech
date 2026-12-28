import prisma from '../../config/database';
import { getSettings } from '../settings/settings.service';

// Wording of the certificates, chosen by each centre. Only what differs from the
// standard wording (frontend/lib/certificateTexts.ts) is stored; '' hides a line.
interface Rule { max: number; required?: boolean; needs?: string[] }
const TITLE: Rule = { max: 40, required: true };
const MENTION: Rule = { max: 20, required: true };
const RULES: Record<string, Rule> = {
    titleSuccess: TITLE, titleParticipation: TITLE, titleAppreciation: TITLE,
    medalSuccess: { max: 14 }, medalParticipation: { max: 14 }, medalAppreciation: { max: 14 },
    introWaves: { max: 90 }, introGeometric: { max: 90 },
    cinF: { max: 90, needs: ['cin'] }, cinM: { max: 90, needs: ['cin'] },
    successF: { max: 90 }, successM: { max: 90 }, participationF: { max: 90 }, participationM: { max: 90 },
    appreciationF: { max: 90 }, appreciationM: { max: 90 },
    mention: { max: 60, needs: ['mention'] }, hours: { max: 60, needs: ['heures'] },
    period: { max: 60, needs: ['debut', 'fin'] }, periodStart: { max: 60, needs: ['debut'] }, periodEnd: { max: 60, needs: ['fin'] },
    signature: { max: 40 }, dateLabel: { max: 40 }, issuedOn: { max: 40, needs: ['date'] }, scan: { max: 40 },
    schoolTitle: TITLE, schoolIntro: { max: 40 }, schoolSentence: { max: 90 }, schoolSignature: { max: 40 }, schoolPlace: { max: 80 }, schoolDate: { max: 40, needs: ['date'] },
    PASSABLE: MENTION, ASSEZ_BIEN: MENTION, BIEN: MENTION, TRES_BIEN: MENTION, EXCELLENT: MENTION,
};

// Font and size of a text, beside it: signatureStyle: 'AMIRI:120' (% of the original), ':120', '' = original
const FONTS = ['CAIRO', 'AMIRI', 'RUQAA', 'KUFI', 'MESSIRI', 'CINZEL', 'PLAYFAIR', 'VIBES', 'MONTSERRAT', 'ARIAL'];
const STYLED = new Set([...Object.keys(RULES).filter(k => RULES[k] !== MENTION), 'name', 'training'].map(k => `${k}Style`));
const checkStyle = (key: string, value: unknown): string => {
    if (value === '') return '';
    const [, font, size] = (typeof value === 'string' && /^([A-Z]*):(\d{2,3})$/.exec(value)) || [];
    if (size === undefined || (font && !FONTS.includes(font)) || Number(size) < 60 || Number(size) > 150) throw new Error(`Police ou taille invalide : ${key}`);
    return `${font}:${size}`;
};

export type CertificateTexts = Record<string, string>;
export const TITLE_KEYS: Record<string, string> = { SUCCESS: 'titleSuccess', PARTICIPATION: 'titleParticipation', APPRECIATION: 'titleAppreciation', TEST: 'schoolTitle' };

export const LANGUAGES = ['AR', 'FR', 'EN'];
export type AllTexts = Record<string, CertificateTexts>; // by language

// Stored as { …Arabic texts, FR: {…}, EN: {…} }: Arabic came first
export const getCertificateTexts = async (): Promise<AllTexts> => {
    const { FR = {}, EN = {}, ...AR } = ((await getSettings()).certificateTexts || {}) as any;
    return { AR, FR, EN };
};

export const checkTexts = (body: any): CertificateTexts => {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Textes invalides');
    const texts: CertificateTexts = {};
    for (const [key, value] of Object.entries(body)) {
        if (STYLED.has(key)) { texts[key] = checkStyle(key, value); continue; }
        const rule = Object.prototype.hasOwnProperty.call(RULES, key) ? RULES[key] : null;
        if (!rule || typeof value !== 'string') throw new Error(`Texte inconnu : ${key}`);
        const v = value.replace(/\s+/g, ' ').trim();
        if (v.length > rule.max) throw new Error(`Texte trop long : ${key} (${rule.max} caractères maximum)`);
        if (!v && rule.required) throw new Error(`Texte requis : ${key}`);
        const missing = v && rule.needs?.find(n => !v.includes(`{${n}}`));
        if (missing) throw new Error(`Il manque {${missing}} dans le texte : ${key}`);
        texts[key] = v;
    }
    return texts;
};

export const saveCertificateTexts = async (body: any): Promise<AllTexts> => {
    if (!body || LANGUAGES.some(l => !body[l]) || Object.keys(body).length !== LANGUAGES.length) throw new Error('Textes invalides, rechargez la page');
    const [AR, FR, EN] = LANGUAGES.map(l => checkTexts(body[l]));
    const settings = await getSettings();
    await prisma.settings.update({ where: { id: settings.id }, data: { certificateTexts: { ...AR, FR, EN } } });
    return { AR, FR, EN };
};
