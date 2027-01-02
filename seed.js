
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

// No password written in the code: SEED_PASSWORD="..." (10 characters or more) is required
const SEED_PASSWORD = process.env.SEED_PASSWORD || '';
if (SEED_PASSWORD.length < 10) {
    console.error('Set SEED_PASSWORD (10 characters or more) first.');
    process.exit(1);
}

const prisma = new PrismaClient();

async function main() {
    console.log('Starting seed...');

    // Clean up existing users first to avoid duplicates
    try {
        await prisma.user.deleteMany();
        console.log('Cleared existing users.');
    } catch (e) {
        console.log('Error clearing users (might be empty):', e);
    }

    // 1. Create Admin
    const adminPassword = await bcrypt.hash(SEED_PASSWORD, 10);
    const admin = await prisma.user.create({
        data: {
            email: 'admin@school.com',
            password: adminPassword,
            name: 'Admin User',
            role: 'ADMIN',
        },
    });
    console.log('Created Admin.');

    // 2. Create Secretary
    const secretaryPassword = await bcrypt.hash(SEED_PASSWORD, 10);
    const secretary = await prisma.user.create({
        data: {
            email: 'secretary@school.com',
            password: secretaryPassword,
            name: 'Secretary User',
            role: 'SECRETARY',
        },
    });
    console.log('Created Secretary.');

    console.log('--------------------------------');
    console.log('✅ USERS CREATED SUCCESSFULLY');
    console.log('--------------------------------');
    console.log('👤 ADMIN:');
    console.log('   Email:    admin@school.com');
    console.log('   Password: (SEED_PASSWORD)');
    console.log('--------------------------------');
    console.log('👤 SECRETARY:');
    console.log('   Email:    secretary@school.com');
    console.log('   Password: (SEED_PASSWORD)');
    console.log('--------------------------------');
}

main()
    .catch((e) => {
        console.error('Seed failed:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
