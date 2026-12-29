import prisma from '../../config/database';
import { assertStudentLimit } from '../../utils/limits';
import { newCardCode, newProfileToken } from '../../utils/token';
import { classifyPaymentNote } from './payments.service';
import { DOSSIER_NOTE, withChange } from '../students/dossier.service';
import { localDate } from '../teacher-attendance/teacher-attendance.service';

// Every dirham counted on the dashboard must be found in Reçus. The page builds the receipts
// of the registrations itself; this gives the other ones: monthly fees, instalments, payments
// typed by hand, and the money of a registration that was deleted ("orphan").

const REGISTRATION = /^(Paiement pour inscription:|Paiement à l'inscription|\[recu:)/;

const trainingOf = (note?: string | null) =>
    note?.match(/^Paiement pour inscription: FORMATION - (.+)$/)?.[1] ?? note?.match(/^Versement formation: (.+) \(mois [^)]*\)$/)?.[1] ?? null;

const describe = (note: string | null, orphan: boolean) => {
    if (!note) return 'Paiement';
    const training = trainingOf(note);
    if (training) return note.startsWith('Versement') ? note.replace('Versement formation: ', '') : training;
    if (note.startsWith('Paiement pour inscription:')) return 'Inscription';
    if (note.startsWith("Paiement à l'inscription")) return orphan ? 'Inscription et premier mois' : 'Inscription';
    return note.replace(/^\[recu:[^\]]*\]/, '').replace(' (dossier modifié)', '');
};

const load = async () => {
    const [payments, inscriptions] = await Promise.all([
        prisma.payment.findMany({ include: { student: { select: { name: true, surname: true, phone: true, parentPhone: true, archivedAt: true } } }, orderBy: { date: 'desc' } }),
        prisma.inscription.findMany({ select: { id: true, studentId: true, type: true, category: true, note: true } }),
    ]);
    const byId = new Map(inscriptions.map(i => [i.id, i]));
    const byStudent = new Map<string, typeof inscriptions>();
    for (const i of inscriptions) byStudent.set(i.studentId, [...(byStudent.get(i.studentId) || []), i]);

    return payments.flatMap(p => {
        const registration = REGISTRATION.test(p.note || '');
        let type = classifyPaymentNote(p.note);
        const own = byStudent.get(p.studentId) || [];
        if (type === 'OTHER' && own.length && own.every(i => i.type === own[0].type)) type = own[0].type === 'MIXTE' ? 'SOUTIEN' : own[0].type;
        // The registration this money was for
        const inscription = p.inscriptionId ? byId.get(p.inscriptionId)
            : own.find(i => i.type === type || (i.type === 'MIXTE' && type !== 'FORMATION'));
        const orphan = !inscription && (registration || !!p.inscriptionId);
        // Already on the receipt of its registration
        if (registration && inscription && !inscription.note?.startsWith(DOSSIER_NOTE)) return [];
        return [{ ...p, type, orphan }];
    });
};

export const getPaymentReceipts = async () => {
    const groups = new Map<string, any>();
    for (const p of await load()) {
        const key = p.orphan ? `${p.studentId}:${p.inscriptionId || trainingOf(p.note) || p.type}` : `${p.studentId}:${p.receiptRef || p.id}`;
        const g = groups.get(key) ?? {
            id: p.id, studentId: p.studentId, receiptRef: p.receiptRef, receiptNo: p.receiptNo, date: p.date,
            name: `${p.student.name} ${p.student.surname === '.' ? '' : p.student.surname || ''}`.trim(),
            phone: p.student.phone || p.student.parentPhone || '', removed: !!p.student.archivedAt,
            type: p.type, method: p.method, orphan: p.orphan, items: [], total: 0,
        };
        if (g.type !== p.type) g.type = 'MIXTE';
        g.items.unshift({ description: describe(p.note, p.orphan), amount: p.amount });
        g.total = Math.round((g.total + p.amount) * 100) / 100;
        groups.set(key, g);
    }
    return Array.from(groups.values());
};

// Puts back a deleted training registration from the money received for it, without any new payment
export const restoreTraining = async (paymentId: string, by?: string) => {
    const all = await load();
    const first = all.find(p => p.id === paymentId);
    if (!first || !first.orphan || first.type !== 'FORMATION') throw new Error('Cette inscription existe déjà : rechargez la page');
    const training = trainingOf(first.note);
    const same = all
        .filter(p => p.orphan && p.studentId === first.studentId && p.type === 'FORMATION' && (first.inscriptionId ? p.inscriptionId === first.inscriptionId : !p.inscriptionId && trainingOf(p.note) === training))
        .sort((a, b) => a.date.getTime() - b.date.getTime());
    const category = same.map(p => trainingOf(p.note)).find(Boolean) || 'Formation';
    // Paid by months: the number of months is written on the instalments
    const months = Math.max(0, ...same.map(p => Number(p.note?.match(/ sur (\d+)\)$/)?.[1]) || 0));
    const amount = Math.round(same.reduce((t, p) => t + p.amount, 0) * 100) / 100;
    if (!(amount > 0)) throw new Error('Aucun montant à rattacher');

    const student = await prisma.student.findUnique({ where: { id: first.studentId } });
    if (!student) throw new Error('Student not found');
    if (student.archivedAt) await assertStudentLimit();
    const today = localDate(new Date()).split('-').reverse().join('/');
    return prisma.$transaction(async (tx) => {
        await tx.student.update({
            where: { id: student.id },
            data: {
                ...(student.archivedAt ? { archivedAt: null, active: true, profileToken: newProfileToken(), cardCode: newCardCode() } : {}),
                history: withChange(student.history, `Inscription rétablie : ${category} (${amount} DH déjà payés)`, by),
            },
        });
        const inscription = await tx.inscription.create({
            data: {
                studentId: student.id, type: 'FORMATION', category, amount, date: same[0].date, receiptRef: same[0].receiptRef, receiptNo: same[0].receiptNo,
                note: `Inscription rétablie le ${today}`, ...(months > 1 ? { installments: months } : {}),
            },
        });
        await tx.payment.updateMany({ where: { id: { in: same.map(p => p.id) } }, data: { inscriptionId: inscription.id } });
        return inscription;
    });
};
