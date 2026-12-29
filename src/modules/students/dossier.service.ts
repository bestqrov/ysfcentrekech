import prisma from '../../config/database';
import { notArchived } from '../../utils/archived';
import { nextReceiptRef } from '../../utils/receiptNumber';
import { localDate } from '../teacher-attendance/teacher-attendance.service';
import { labelForSubjectKey } from '../tuitions/tuitions.service';

// One person = one dossier. A student who comes back is found by name, phone and CIN,
// and the new subjects go in the existing dossier, with the date of the change.

// Start of the note of a registration added to an existing dossier. Its receipt is built
// from the payments (payments/receipts.service.ts), not from the student's subjects.
export const DOSSIER_NOTE = 'Dossier modifié';

const plain = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// "Alami Mohammed" and "Mohammed ALAMI" are the same name ("." = no surname given)
const nameKey = (...parts: unknown[]) => plain(parts.join(' ')).split(/[^\p{L}\p{N}]+/u).filter(Boolean).sort().join(' ');
// 0612345678, +212 6 12 34 56 78 and 00212612345678 are the same number
const phoneKey = (v: unknown) => { const d = String(v ?? '').replace(/\D/g, ''); return d.length >= 9 ? d.slice(-9) : ''; };
const cinKey = (v: unknown) => plain(v).replace(/[^a-z0-9]/g, '');
const cents = (n: number) => Math.round(n * 100) / 100;
const frDate = (d: Date) => localDate(d).split('-').reverse().join('/');

export interface PersonQuery { name?: string; surname?: string; phone?: string; parentPhone?: string; cin?: string }

// sure: same name and same phone, or same CIN. Otherwise only the name is the same.
export const findDossiers = async (q: PersonQuery) => {
    const name = nameKey(q.name, q.surname);
    const phones = [phoneKey(q.phone), phoneKey(q.parentPhone)].filter(Boolean);
    const cin = cinKey(q.cin);
    if (!name.includes(' ') && cin.length < 5) return [];

    const people = await prisma.student.findMany({
        where: notArchived,
        select: { id: true, name: true, surname: true, phone: true, parentPhone: true, cin: true },
    });
    const found = people
        .map(p => {
            const sameName = !!name && nameKey(p.name, p.surname) === name;
            const samePhone = [phoneKey(p.phone), phoneKey(p.parentPhone)].some(x => x && phones.includes(x));
            return { id: p.id, sameName, sure: (sameName && samePhone) || (cin.length >= 5 && cinKey(p.cin) === cin) };
        })
        .filter(p => p.sameName || p.sure)
        .sort((a, b) => Number(b.sure) - Number(a.sure))
        .slice(0, 5);
    if (!found.length) return [];

    const ids = found.map(f => f.id);
    const month = localDate(new Date()).slice(0, 7);
    const [students, tuitions] = await Promise.all([
        prisma.student.findMany({
            where: { id: { in: ids } },
            select: {
                id: true, name: true, surname: true, phone: true, email: true, cin: true, address: true, birthPlace: true,
                parentName: true, parentPhone: true, parentRelation: true, schoolLevel: true, schoolYear: true, currentSchool: true,
                subjects: true, history: true, createdAt: true,
                inscriptions: { select: { type: true, category: true } },
            },
        }),
        prisma.monthlyTuition.findMany({ where: { studentId: { in: ids }, month }, select: { studentId: true, subjectKey: true, amountPaid: true } }),
    ]);
    return found.flatMap(f => {
        const s = students.find(x => x.id === f.id);
        if (!s) return [];
        const paidThisMonth = Object.fromEntries(tuitions.filter(t => t.studentId === f.id).map(t => [t.subjectKey, t.amountPaid]));
        return [{ ...s, sure: f.sure, paidThisMonth }];
    });
};

export interface DossierChange { date: string; by?: string; text: string }

export const withChange = (history: unknown, text: string, by?: string): any =>
    [...(Array.isArray(history) ? history : []), { date: new Date().toISOString(), ...(by ? { by } : {}), text } satisfies DossierChange];

// What is still to pay this month and what each subject's month becomes.
// Same rule as chargeFor in frontend/lib/pack.ts (the page shows it before saving).
export const chargeFor = (prices: Record<string, number>, paid: Record<string, number>, pack: boolean) => {
    const keys = Object.keys(prices);
    const already = (k: string) => paid[k] || 0;
    if (!pack) {
        const after = Object.fromEntries(keys.map(k => [k, Math.max(prices[k], already(k))]));
        return { total: cents(keys.reduce((t, k) => t + after[k] - already(k), 0)), after };
    }
    // Pack: what was paid for any of its subjects counts for the whole pack
    const price = cents(keys.reduce((t, k) => t + prices[k], 0));
    const before = cents(keys.reduce((t, k) => t + already(k), 0));
    const after: Record<string, number> = { ...prices };
    if (before > price) after[keys[0]] = cents(after[keys[0]] + before - price); // paid more than the pack: kept
    return { total: Math.max(0, cents(price - before)), after };
};

export interface EnrollData {
    department?: 'SOUTIEN' | 'COMMUNICATION';
    subjects: Record<string, number>;
    pack?: boolean;
    inscriptionFee: number;
    amountPaid: number; // total shown on the page: refused if it is not what is due any more
    person: Record<string, any>;
    by?: string;
}

export const enrollExisting = async (id: string, data: EnrollData) => {
    const student = await prisma.student.findUnique({ where: { id }, include: { inscriptions: true } });
    if (!student || student.archivedAt) throw new Error('Dossier introuvable');

    const now = new Date();
    const month = localDate(now).slice(0, 7);
    const communicationOnly = data.department === 'COMMUNICATION';
    const isCom = (k: string) => k.startsWith('com_');
    const next: Record<string, number> = {};
    for (const [k, v] of Object.entries(data.subjects)) {
        const price = Number(v);
        if (!Number.isFinite(price) || price < 0) throw new Error('Prix invalide');
        if (communicationOnly && !isCom(k)) throw new Error('Matière invalide');
        next[k] = price;
    }
    const keys = Object.keys(next);
    if (!keys.length) throw new Error('Choisissez au moins une matière');

    // The Communication page does not show the soutien subjects: they stay as they are
    const old: Record<string, any> = student.subjects && typeof student.subjects === 'object' && !Array.isArray(student.subjects) ? student.subjects as any : {};
    const kept = communicationOnly ? Object.fromEntries(Object.entries(old).filter(([k]) => !isCom(k))) : {};

    const [rows, catalog] = await Promise.all([
        prisma.monthlyTuition.findMany({ where: { studentId: id, month, subjectKey: { in: keys } } }),
        prisma.pricing.findMany({ where: { active: true, category: { in: ['SOUTIEN', 'COMMUNICATION'] } }, select: { subject: true, category: true } }),
    ]);
    const paid = Object.fromEntries(rows.map(r => [r.subjectKey, r.amountPaid]));
    const charge = chargeFor(next, paid, !!data.pack);
    const total = cents(charge.total + data.inscriptionFee);
    if (Math.abs(total - data.amountPaid) > 0.01) throw new Error('Le dossier vient de changer : rechargez la page avant de continuer');

    // Department(s) of this registration, and those the dossier does not have yet
    const has = (t: string) => student.inscriptions.some(i => i.type === t || i.type === 'MIXTE');
    const kind = (com: boolean, soutien: boolean) => (com && soutien ? 'MIXTE' : com ? 'COMMUNICATION' : 'SOUTIEN') as 'MIXTE' | 'COMMUNICATION' | 'SOUTIEN';
    const com = keys.some(isCom), soutien = keys.some(k => !isCom(k));
    const type = kind(com, soutien);
    const newCom = com && !has('COMMUNICATION'), newSoutien = soutien && !has('SOUTIEN');
    const registration = data.inscriptionFee > 0 ? type : newCom || newSoutien ? kind(newCom, newSoutien) : null;

    const label = (k: string) => labelForSubjectKey(k, catalog);
    const oldKeys = Object.keys(old).filter(k => old[k] && (!communicationOnly || isCom(k)));
    const changes = [
        ...keys.filter(k => !oldKeys.includes(k)).map(k => `+ ${label(k)} (${next[k]} DH)`),
        ...keys.filter(k => oldKeys.includes(k) && Number(old[k]) !== next[k]).map(k => `${label(k)} : ${Number(old[k])} → ${next[k]} DH`),
        ...oldKeys.filter(k => !keys.includes(k)).map(k => `− ${label(k)}`),
        ...(data.pack ? [`Pack ${cents(keys.reduce((t, k) => t + next[k], 0))} DH / mois`] : []),
        ...(total > 0 ? [`payé ${total} DH`] : []),
    ];

    const receiptRef = total > 0 || registration ? await nextReceiptRef(type) : null;
    // Lines of the receipt
    const items = [
        ...(data.inscriptionFee > 0 ? [{ description: 'Inscription', amount: data.inscriptionFee }] : []),
        ...(charge.total <= 0 ? [] : data.pack
            ? [{ description: `Pack : ${keys.map(label).join(' + ')}`, amount: charge.total }]
            : keys.map(k => ({ description: label(k), amount: cents(charge.after[k] - (paid[k] || 0)) })).filter(i => i.amount > 0)),
    ];

    await prisma.$transaction(async (tx) => {
        // Earlier receipts are rebuilt from the student's subjects: keep what they said
        for (const i of student.inscriptions) {
            if (i.type !== 'FORMATION' && !i.subjects && !i.note?.startsWith(DOSSIER_NOTE)) {
                await tx.inscription.update({ where: { id: i.id }, data: { subjects: old } });
            }
        }

        await tx.student.update({
            where: { id },
            data: {
                ...data.person,
                active: true,
                subjects: { ...kept, ...next },
                history: withChange(student.history, changes.join(' ; ') || 'Coordonnées mises à jour', data.by),
            },
        });

        const inscription = registration ? await tx.inscription.create({
            data: {
                studentId: id, type: registration, category: data.person.schoolLevel || student.schoolLevel || 'Unknown',
                amount: data.inscriptionFee, date: now, note: `${DOSSIER_NOTE} le ${frDate(now)}`, receiptRef,
            },
        }) : null;

        // Each department's money apart, as on every other payment
        const comDue = keys.filter(isCom).reduce((t, k) => t + charge.after[k] - (paid[k] || 0), 0);
        const comPart = cents(Math.min(charge.total, Math.max(0, soutien ? comDue : charge.total)));
        // The note is what a reprinted receipt says: only the subjects paid today
        const charged = data.pack ? keys : keys.filter(k => charge.after[k] > (paid[k] || 0));
        const monthly = (list: string[]) => `Mensualité ${list.map(label).join(', ')} - ${month} (dossier modifié)`;
        const payments = [
            { amount: data.inscriptionFee, note: `Paiement pour inscription: ${type === 'COMMUNICATION' ? 'COMMUNICATION' : 'SOUTIEN'} - ${student.schoolLevel || 'Dossier'}`, inscriptionId: inscription?.id },
            { amount: cents(charge.total - comPart), note: monthly(charged.filter(k => !isCom(k))) },
            { amount: comPart, note: monthly(charged.filter(isCom)) },
        ].filter(p => p.amount > 0);
        for (const p of payments) {
            const transaction = await tx.transaction.create({
                data: { type: 'INCOME', amount: p.amount, category: 'Paiement Scolarité', description: `Paiement de ${student.name} ${student.surname} (CASH)`, date: now },
            });
            await tx.payment.create({ data: { studentId: id, method: 'CASH', date: now, receiptRef, transactionId: transaction.id, ...p } });
        }

        for (const k of keys) {
            const amountPaid = charge.after[k];
            if (amountPaid <= 0 && !rows.some(r => r.subjectKey === k)) continue;
            const values = { amountDue: next[k], amountPaid, status: (amountPaid >= next[k] ? 'PAID' : 'PARTIAL') as 'PAID' | 'PARTIAL', paymentDate: now, method: 'CASH' };
            await tx.monthlyTuition.upsert({
                where: { studentId_subjectKey_month: { studentId: id, subjectKey: k, month } },
                update: values,
                create: { studentId: id, subjectKey: k, subjectLabel: label(k), month, note: 'Payé à la modification du dossier', ...values },
            });
        }
    });

    return { id, receiptRef, items, total };
};
