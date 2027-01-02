import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

// No password written in the code: SEED_PASSWORD="..." (10 characters or more) is required
const SEED_PASSWORD = process.env.SEED_PASSWORD || '';
if (SEED_PASSWORD.length < 10) {
    console.error('Set SEED_PASSWORD (10 characters or more) first.');
    process.exit(1);
}

const prisma = new PrismaClient();

async function main() {
    console.log('Starting database seed...');

    // Create admin account
    const hashedAdminPassword = await bcrypt.hash(SEED_PASSWORD, 10);

    const admin = await prisma.user.upsert({
        where: { email: 'admin@youmed.com' },
        update: {},
        create: {
            email: 'admin@youmed.com',
            password: hashedAdminPassword,
            name: 'Administrateur YOUMED',
            role: 'ADMIN',
        },
    });

    const adminAlias = await prisma.user.upsert({
        where: { email: 'admin@school.com' },
        update: {
            name: 'Administrateur YOUMED',
            password: hashedAdminPassword,
            role: 'ADMIN',
        },
        create: {
            email: 'admin@school.com',
            password: hashedAdminPassword,
            name: 'Administrateur YOUMED',
            role: 'ADMIN',
        },
    });

    console.log('✅ Admin account created:', {
        email: admin.email,
        name: admin.name,
        role: admin.role,
    });
    console.log('✅ Admin alias account created:', {
        email: adminAlias.email,
        name: adminAlias.name,
        role: adminAlias.role,
    });

    // Create secretary account
    const hashedPassword = await bcrypt.hash(SEED_PASSWORD, 10);

    const secretary = await prisma.user.upsert({
        where: { email: 'secretary@youmed.com' },
        update: {
            name: 'Souad Injah',
        },
        create: {
            email: 'secretary@youmed.com',
            password: hashedPassword,
            name: 'Souad Injah',
            role: 'SECRETARY',
        },
    });

    console.log('✅ Secretary account created:', {
        email: secretary.email,
        name: secretary.name,
        role: secretary.role,
    });

    // Create sample students if not exists
    const sampleStudents = [
        { name: 'Youssef', surname: 'El Malki', phone: '+212600000001', email: 'youssef@example.com', schoolLevel: 'Lycée', currentSchool: 'Lycée Al Qods' },
        { name: 'Salma', surname: 'Chahdi', phone: '+212600000002', email: 'salma@example.com', schoolLevel: 'Collège', currentSchool: 'Collège Ibn Sina' },
        { name: 'Imane', surname: 'Bennani', phone: '+212600000003', email: 'imane@example.com', schoolLevel: 'Primaire', currentSchool: 'École Al Fath' }
    ];

    for (const studentInfo of sampleStudents) {
        const existingStudent = await prisma.student.findFirst({ where: { email: studentInfo.email } });
        if (!existingStudent) {
            const student = await prisma.student.create({
                data: {
                    ...studentInfo,
                    active: true,
                    subjects: { math: 150, french: 130, english: 120 },
                },
            });

            await prisma.inscription.create({
                data: {
                    studentId: student.id,
                    type: 'SOUTIEN',
                    category: studentInfo.schoolLevel || 'SOUTIEN',
                    amount: 500,
                    note: 'Inscription de test',
                },
            });

            await prisma.payment.create({
                data: {
                    studentId: student.id,
                    amount: 500,
                    method: 'Cash',
                    note: 'Paiement initial',
                },
            });

            console.log(`✅ Created sample student: ${student.name} ${student.surname}`);
        } else {
            console.log(`ℹ️ Sample student already exists: ${studentInfo.email}`);
        }
    }

    console.log('\n📋 Login Credentials:');
    console.log('\n🔐 ADMIN:');
    console.log('Email: admin@youmed.com');
    console.log('Password: (SEED_PASSWORD)');
    console.log('\n🔐 SECRETARY:');
    console.log('Email: secretary@youmed.com');
    console.log('Password: (SEED_PASSWORD)');
    console.log('\n⚠️  Please change the passwords after first login!');

    // Create sample formations
    const formations = [
        {
            name: 'Développement Web Fullstack',
            duration: '6 mois',
            price: 3000,
            description: 'Formation complète en développement web (HTML, CSS, JS, React, Node.js)',
        },
        {
            name: 'Marketing Digital',
            duration: '3 mois',
            price: 1500,
            description: 'Maîtrisez les réseaux sociaux et la publicité en ligne',
        },
        {
            name: 'Design Graphique',
            duration: '4 mois',
            price: 2000,
            description: 'Apprenez Photoshop, Illustrator et InDesign',
        },
        {
            name: 'Comptabilité Pratique',
            duration: '3 mois',
            price: 1800,
            description: 'Formation pratique sur Sage et Excel',
        },
    ];

    console.log('\nCreating sample formations...');
    for (const formation of formations) {
        const existing = await prisma.formation.findFirst({
            where: { name: formation.name }
        });

        if (!existing) {
            await prisma.formation.create({
                data: formation
            });
            console.log(`Created formation: ${formation.name}`);
        } else {
            console.log(`Formation already exists: ${formation.name}`);
        }
    }

    // Create default pricing
    const pricingItems = [
        // LYCEE
        { category: 'SOUTIEN', level: 'Lycée', subject: 'Maths', price: 200 },
        { category: 'SOUTIEN', level: 'Lycée', subject: 'Physique et Chimique', price: 200 },
        { category: 'SOUTIEN', level: 'Lycée', subject: 'S.V.T', price: 200 },
        { category: 'SOUTIEN', level: 'Lycée', subject: 'Anglais', price: 150 },
        { category: 'SOUTIEN', level: 'Lycée', subject: 'Français', price: 150 },

        // COLLEGE
        { category: 'SOUTIEN', level: 'Collège', subject: 'Maths', price: 150 },
        { category: 'SOUTIEN', level: 'Collège', subject: 'Physique et Chimique', price: 150 },
        { category: 'SOUTIEN', level: 'Collège', subject: 'S.V.T', price: 150 },
        { category: 'SOUTIEN', level: 'Collège', subject: 'Anglais', price: 100 },

        // PRIMAIRE
        { category: 'SOUTIEN', level: 'Primaire', subject: 'Maths', price: 100 },
        { category: 'SOUTIEN', level: 'Primaire', subject: 'Français', price: 100 },
        { category: 'SOUTIEN', level: 'Primaire', subject: 'Français Communication', price: 100 },
        { category: 'SOUTIEN', level: 'Primaire', subject: 'Calcul Mental', price: 100 },
    ];

    console.log('\nCreating default pricing...');
    for (const item of pricingItems) {
        // Upsert based on composite key logic if possible, or just create if not exists
        // Since we don't have a unique constraint on (category, level, subject) easy to use here without ID,
        // we'll check first.
        const existing = await prisma.pricing.findFirst({
            where: {
                level: item.level,
                subject: item.subject,
                category: item.category
            }
        });

        if (!existing) {
            await prisma.pricing.create({
                data: {
                    ...item,
                    active: true
                }
            });
            console.log(`Created pricing: ${item.level} - ${item.subject}`);
        } else {
            console.log(`Pricing already exists: ${item.level} - ${item.subject}`);
        }
    }

    console.log('\n✅ Database seed completed!');
}

main()
    .catch((e) => {
        console.error('Error seeding database:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
