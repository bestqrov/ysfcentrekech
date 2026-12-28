import prisma from '../../config/database';
import { nextReceiptRef } from '../../utils/receiptNumber';
import { newProfileToken } from '../../utils/token';
import { getPublicProfile } from '../settings/settings.service';
import { checkImageId } from './certificates.images';
import { CertificateTexts, checkTexts, getCertificateTexts, LANGUAGES, TITLE_KEYS } from './certificates.texts';

const TYPES = ['SUCCESS', 'PARTICIPATION', 'APPRECIATION', 'TEST'];
const DESIGNS = ['WAVES', 'GEOMETRIC', 'ELEGANT', 'CRIMSON', 'ROYAL', 'BURGUNDY'];
const MENTIONS = ['PASSABLE', 'ASSEZ_BIEN', 'BIEN', 'TRES_BIEN', 'EXCELLENT'];
const MAX_AT_ONCE = 100;

const text = (value: unknown, label: string, max: number): string => {
    const v = String(value ?? '').replace(/\s+/g, ' ').trim();
    if (!v) throw new Error(`${label} est requis`);
    if (v.length > max) throw new Error(`${label} est trop long (${max} caractères maximum)`);
    return v;
};
const oneOf = (value: unknown, allowed: string[], label: string): string => {
    if (!allowed.includes(String(value))) throw new Error(`${label} invalide`);
    return String(value);
};
const day = (value: unknown, label: string): string | null => {
    if (value === undefined || value === null || value === '') return null;
    const v = String(value);
    const d = new Date(`${v}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) throw new Error(`${label} invalide`);
    return v;
};

// Language, and the wording: the centre's own plus what was changed for this certificate
const wording = async (body: any) => {
    const language = oneOf(body?.language ?? 'AR', LANGUAGES, 'La langue');
    const own = checkTexts(body?.texts ?? {});
    return { language, texts: { ...(await getCertificateTexts())[language], ...own } };
};
// The same certificate may exist once in each language
const alreadyIssued = <C extends { revokedAt: Date | null; language: string | null; studentName: string; number: string }>(list: C[], language: string) => {
    const active = list.find(c => !c.revokedAt && (c.language || 'AR') === language);
    if (active) throw new Error(`${active.studentName} a déjà cette attestation (${active.number}). Réimprimez-la depuis le registre, ou annulez-la d'abord.`);
};

export const listCertificates = () => prisma.certificate.findMany({ orderBy: { createdAt: 'desc' } });

// One certificate per person. Everything is checked before the first one is
// created, so a mistake on one line does not leave half a group done.
export const issueCertificates = async (body: any, issuedByName?: string) => {
    const type = oneOf(body?.type, TYPES, "Le type d'attestation");
    if (type === 'APPRECIATION' || type === 'TEST') return issueToStudents(type, body, issuedByName);
    const design = oneOf(body?.design, DESIGNS, 'Le modèle');
    // Kept with the certificate: a later change of wording does not alter it
    const { language, texts } = await wording(body);
    const imageId = await checkImageId(body?.imageId);
    const trainingName = text(body?.trainingName, 'Le nom de la formation', 90);
    const startDate = day(body?.startDate, 'La date de début');
    const endDate = day(body?.endDate, 'La date de fin');
    const issuedOn = day(body?.issuedOn, 'La date de délivrance');
    if (!issuedOn) throw new Error('La date de délivrance est requise');
    if (startDate && endDate && endDate < startDate) throw new Error('La date de fin est avant la date de début');
    let hours: number | null = null;
    if (body?.hours !== undefined && body.hours !== null && body.hours !== '') {
        hours = Number(body.hours);
        if (!Number.isInteger(hours) || hours < 1 || hours > 5000) throw new Error("Le nombre d'heures est invalide");
    }

    if (!Array.isArray(body?.people) || !body.people.length) throw new Error('Choisissez au moins un stagiaire');
    if (body.people.length > MAX_AT_ONCE) throw new Error(`${MAX_AT_ONCE} attestations maximum à la fois`);
    const people = body.people.map((p: any) => ({
        inscriptionId: String(p?.inscriptionId || ''),
        studentName: text(p?.name, 'Le nom du stagiaire', 70),
        gender: oneOf(p?.gender, ['F', 'M'], 'Le genre'),
        mention: type === 'SUCCESS' && p?.mention ? oneOf(p.mention, MENTIONS, 'La mention') : null,
    }));
    const ids: string[] = people.map((p: { inscriptionId: string }) => p.inscriptionId);
    if (ids.some(id => !/^[0-9a-f]{24}$/.test(id)) || new Set(ids).size !== ids.length) throw new Error('Liste de stagiaires invalide');

    const [inscriptions, existing] = await Promise.all([
        prisma.inscription.findMany({
            where: { id: { in: ids }, type: 'FORMATION' },
            select: { id: true, studentId: true, category: true, student: { select: { cin: true } } },
        }),
        prisma.certificate.findMany({ where: { inscriptionId: { in: ids }, type }, select: { studentName: true, number: true, revokedAt: true, language: true } }),
    ]);
    const byId = new Map(inscriptions.map(i => [i.id, i]));
    if (byId.size !== ids.length) throw new Error('Inscription introuvable');
    alreadyIssued(existing, language);

    const created = [];
    for (const p of people) {
        const inscription = byId.get(p.inscriptionId)!;
        const number = await nextReceiptRef('CERTIFICATE');
        if (!number) throw new Error("Impossible d'attribuer un numéro");
        created.push(await prisma.certificate.create({
            data: {
                ...p, number, token: newProfileToken(), type, design, trainingName, hours, startDate, endDate, issuedOn,
                studentId: inscription.studentId, category: inscription.category, cin: inscription.student?.cin || null, issuedByName, language, texts, imageId,
            },
        }));
    }
    return created;
};

// For any student, trainee or not. APPRECIATION: prize, party, contest…
// TEST: the school's own model, where each person has their own subject or level.
const issueToStudents = async (type: 'APPRECIATION' | 'TEST', body: any, issuedByName?: string) => {
    const test = type === 'TEST';
    const design = test ? 'SCHOOL' : oneOf(body?.design, DESIGNS, 'Le modèle');
    const occasion = test ? '' : text(body?.trainingName, "L'occasion", 90);
    const issuedOn = day(body?.issuedOn, 'La date de délivrance');
    if (!issuedOn) throw new Error('La date de délivrance est requise');
    const { language, texts } = await wording(body);
    const imageId = await checkImageId(body?.imageId);

    if (!Array.isArray(body?.people) || !body.people.length) throw new Error('Choisissez au moins un élève');
    if (body.people.length > MAX_AT_ONCE) throw new Error(`${MAX_AT_ONCE} attestations maximum à la fois`);
    const people: { studentId: string; studentName: string; gender: string | null; trainingName: string }[] = body.people.map((p: any) => ({
        studentId: String(p?.studentId || ''),
        studentName: text(p?.name, "Le nom de l'élève", 70),
        // The wording of the test model is the same for everybody
        gender: test && !p?.gender ? null : oneOf(p?.gender, ['F', 'M'], 'Le genre'),
        trainingName: test ? text(p?.training, 'Le test ou niveau', 90) : occasion,
    }));
    const ids = people.map(p => p.studentId);
    if (ids.some(id => !/^[0-9a-f]{24}$/.test(id)) || new Set(ids).size !== ids.length) throw new Error("Liste d'élèves invalide");

    const [found, same] = await Promise.all([
        prisma.student.count({ where: { id: { in: ids } } }),
        prisma.certificate.findMany({ where: { studentId: { in: ids }, type, issuedOn }, select: { studentId: true, trainingName: true, studentName: true, number: true, revokedAt: true, language: true } }),
    ]);
    if (found !== ids.length) throw new Error('Élève introuvable');
    alreadyIssued(same.filter(c => people.some(p => p.studentId === c.studentId && p.trainingName === c.trainingName)), language);

    const created = [];
    for (const p of people) {
        const number = await nextReceiptRef('CERTIFICATE');
        if (!number) throw new Error("Impossible d'attribuer un numéro");
        created.push(await prisma.certificate.create({
            data: { ...p, number, token: newProfileToken(), type, design, category: test ? "Modèle de l'école" : 'Appréciation', issuedOn, issuedByName, language, texts, imageId },
        }));
    }
    return created;
};

// The number is never used again; the verification page then says "annulée"
export const revokeCertificate = async (id: string) => {
    const certificate = await prisma.certificate.findUnique({ where: { id } });
    if (!certificate) throw new Error('Attestation introuvable');
    if (certificate.revokedAt) return certificate;
    return prisma.certificate.update({ where: { id }, data: { revokedAt: new Date() } });
};

// Public page: only what is needed to compare with the paper (no CIN, no phone)
export const getPublicCertificate = async (token: string) => {
    if (!token || token.length < 16) return null;
    const c = await prisma.certificate.findFirst({ where: { token } });
    if (!c) return null;
    const school = await getPublicProfile();
    const texts = (c.texts || {}) as CertificateTexts;
    return {
        number: c.number, type: c.type, studentName: c.studentName, trainingName: c.trainingName, hours: c.hours,
        startDate: c.startDate, endDate: c.endDate, mention: c.mention, issuedOn: c.issuedOn, revoked: !!c.revokedAt, language: c.language || 'AR',
        // Same words as on the paper, when the centre changed them
        title: texts[TITLE_KEYS[c.type]], mentionLabel: c.mention ? texts[c.mention] : undefined,
        school: { schoolName: school.schoolName, logo: school.logo },
    };
};
