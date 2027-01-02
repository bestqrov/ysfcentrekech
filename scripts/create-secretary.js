const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

// No password written in the code: SEED_PASSWORD="..." (10 characters or more) is required
const SEED_PASSWORD = process.env.SEED_PASSWORD || '';
if (SEED_PASSWORD.length < 10) {
    console.error('Set SEED_PASSWORD (10 characters or more) first.');
    process.exit(1);
}

const prisma = new PrismaClient();

async function createSecretary() {
    try {
        // Hash the password
        const hashedPassword = await bcrypt.hash(SEED_PASSWORD, 10);

        // Create secretary account
        const secretary = await prisma.user.create({
            data: {
                email: 'secretary@school.com',
                password: hashedPassword,
                name: 'Secretary',
                role: 'SECRETARY',
            },
        });

        console.log('Secretary account created successfully:');
        console.log(secretary.email);
    } catch (error) {
        console.error('Error creating secretary:', error);
    } finally {
        await prisma.$disconnect();
    }
}

createSecretary();
