import { Request, Response } from 'express';
import prisma from '../../config/database';
import { isInstallmentPlan, parseInstallments, paymentsOf, withPaid } from '../inscriptions/installments';

export const createFormation = async (req: Request, res: Response) => {
    try {
        const { name, duration, price, description } = req.body;
        let installments: number | undefined;
        try {
            installments = parseInstallments(req.body.installments);
        } catch (e: any) {
            res.status(400).json({ error: e.message });
            return;
        }
        const formation = await prisma.formation.create({
            data: {
                name,
                duration,
                price: parseFloat(price),
                description,
                installments,
            },
        });
        res.status(201).json(formation);
    } catch (error) {
        res.status(500).json({ error: 'Error creating formation' });
    }
};

// Trainings can also be priced on the "Finance › Prix" page, which stores them as
// Pricing rows (category FORMATION). Mirror those rows into the Formation table so
// they appear everywhere trainings are listed (inscription, groups, teachers).
// Prix is the price reference: a matching Formation gets its price/duration updated.
// Rows with price 0 are skipped (unconfigured defaults seeded by the Prix page).
const syncFormationsFromPricing = async () => {
    const [priced, existing] = await Promise.all([
        prisma.pricing.findMany({ where: { category: 'FORMATION', active: true } }),
        prisma.formation.findMany(),
    ]);
    const byName = new Map(existing.map(f => [f.name.trim().toLowerCase(), f]));

    for (const row of priced) {
        const name = row.subject.trim();
        if (!name || !(row.price > 0)) continue;
        const duration = (row.description || '').trim();
        const match = byName.get(name.toLowerCase());

        if (!match) {
            const created = await prisma.formation.create({ data: { name, duration, price: row.price, installments: row.installments } });
            byName.set(name.toLowerCase(), created);
        } else if (match.price !== row.price || (duration && match.duration !== duration) || (row.installments && match.installments !== row.installments)) {
            await prisma.formation.update({
                where: { id: match.id },
                data: { price: row.price, ...(duration ? { duration } : {}), ...(row.installments ? { installments: row.installments } : {}) },
            });
        }
    }
};

export const getFormations = async (req: Request, res: Response) => {
    try {
        try {
            await syncFormationsFromPricing();
        } catch (syncError) {
            console.error('Formation sync from pricing failed:', syncError);
        }
        const formations = await prisma.formation.findMany({
            orderBy: { createdAt: 'desc' },
        });
        res.json(formations);
    } catch (error) {
        res.status(500).json({ error: 'Error fetching formations' });
    }
};

export const updateFormation = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { name, duration, price, description } = req.body;
        let installments: number | undefined;
        try {
            installments = parseInstallments(req.body.installments);
        } catch (e: any) {
            res.status(400).json({ error: e.message });
            return;
        }
        const formation = await prisma.formation.update({
            where: { id },
            data: {
                name,
                duration,
                price: parseFloat(price),
                description,
                installments,
            },
        });
        res.json(formation);
    } catch (error) {
        res.status(500).json({ error: 'Error updating formation' });
    }
};

export const deleteFormation = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        await prisma.formation.delete({
            where: { id },
        });
        res.status(204).send();
    } catch (error) {
        res.status(500).json({ error: 'Error deleting formation' });
    }
};

export const getAnalytics = async (req: Request, res: Response) => {
    try {
        const totalFormations = await prisma.formation.count();
        const totalInscriptions = await prisma.inscription.count({
            where: { type: 'FORMATION' }
        });
        // Money really received: registrations paid in full, and the installments paid
        const inscriptions = await prisma.inscription.findMany({
            where: { type: 'FORMATION' },
            select: { id: true, amount: true, createdAt: true, installments: true },
        });
        const full = inscriptions.filter(i => !isInstallmentPlan(i));
        const installments = await paymentsOf(inscriptions.filter(isInstallmentPlan).map(i => i.id));
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const sum = (list: { amount: number }[]) => list.reduce((s, x) => s + x.amount, 0);

        // Get recent inscriptions
        const recentInscriptions = await prisma.inscription.findMany({
            where: { type: 'FORMATION' },
            take: 5,
            orderBy: { createdAt: 'desc' },
            include: {
                student: true
            }
        });

        res.json({
            totalFormations,
            totalInscriptions,
            totalRevenue: sum(full) + sum(installments),
            monthlyRevenue: sum(full.filter(i => i.createdAt >= startOfMonth)) + sum(installments.filter(p => p.date >= startOfMonth)),
            recentInscriptions: await withPaid(recentInscriptions)
        });
    } catch (error) {
        console.error('Analytics error:', error);
        res.status(500).json({ error: 'Error fetching analytics' });
    }
};
