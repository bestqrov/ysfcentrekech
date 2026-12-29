import { createHash, randomInt } from 'crypto';
import { rootPrisma } from '../config/database';
import { env } from '../config/env';
import { hashPassword } from '../utils/bcrypt';
import { sendMail } from '../utils/mailer';
import { forgetUser } from '../middlewares/auth.middleware';

export class CodeError extends Error {}

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
const LENGTH = 24;
const HOURS = 24;

const clean = (code: unknown) => String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const hash = (code: string) => createHash('sha256').update(code).digest('hex');

export const publicUrl = () => env.FRONTEND_URL.split(',')[0].trim().replace(/\/+$/, '');

// New code for an account; the ones sent before stop working.
// The code is after the # of the link: browsers never send it to a server or in a Referer.
export const createCode = async (user: { id: string; email: string; name: string }, byEmail: boolean, base = publicUrl()) => {
    const code = Array.from({ length: LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
    const shown = code.match(/.{4}/g)!.join('-');
    const link = `${base}/reinitialiser#${shown}`;
    await rootPrisma.accountCode.deleteMany({ where: { userId: user.id } });
    const row = await rootPrisma.accountCode.create({
        data: { userId: user.id, codeHash: hash(code), byEmail, expiresAt: new Date(Date.now() + HOURS * 3600_000) },
    });
    const sent = byEmail && await sendMail({
        to: user.email, subject: 'Votre nouveau mot de passe ArwaEduc',
        lines: [`Bonjour ${user.name},`, 'Choisissez un nouveau mot de passe avec ce lien, valable 24 heures. Si vous n\'avez rien demandé, ignorez ce message.'],
        button: { label: 'Choisir un mot de passe', url: link }, code: shown,
    });
    // Not sent: the super admin passes the link on another way, so it proves nothing about the address
    if (byEmail && !sent) await rootPrisma.accountCode.update({ where: { id: row.id }, data: { byEmail: false } });
    return { code: shown, link, sent };
};

const findCode = async (raw: unknown) => {
    const code = clean(raw);
    const row = code.length === LENGTH ? await rootPrisma.accountCode.findUnique({ where: { codeHash: hash(code) } }) : null;
    const user = row && !row.used && row.expiresAt > new Date() ? await rootPrisma.user.findUnique({ where: { id: row.userId } }) : null;
    if (!row || !user) throw new CodeError('Code incorrect, déjà utilisé ou expiré. Demandez un nouveau lien.');
    return { row, user };
};

export const describeCode = async (raw: unknown) => {
    const { row, user } = await findCode(raw);
    const centre = user.centreId ? await rootPrisma.centre.findUnique({ where: { id: user.centreId } }) : null;
    return { name: user.name, email: user.email, centre: centre?.name || '' };
};

export const consumeCode = async (raw: unknown, password: unknown) => {
    if (typeof password !== 'string' || password.length < 8) throw new CodeError('Mot de passe : 8 caractères minimum');
    const { row, user } = await findCode(raw);
    const hashed = await hashPassword(password);
    // Only one request can take the code
    const taken = await rootPrisma.accountCode.updateMany({ where: { id: row.id, used: false }, data: { used: true } });
    if (!taken.count) throw new CodeError('Code déjà utilisé.');
    try {
        await rootPrisma.user.update({
            where: { id: user.id },
            data: { password: hashed, passwordChangedAt: new Date(), ...(row.byEmail ? { emailVerifiedAt: new Date() } : {}) },
        });
    } catch (e) {
        await rootPrisma.accountCode.update({ where: { id: row.id }, data: { used: false } }); // can be tried again
        throw e;
    }
    forgetUser(user.id);
    return { email: user.email };
};
