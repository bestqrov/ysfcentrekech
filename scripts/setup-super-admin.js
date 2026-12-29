require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
    const rawEmail = process.env.SUPER_ADMIN_EMAIL;
    const password = process.env.SUPER_ADMIN_PASSWORD;
    if (!rawEmail || !password) {
        throw new Error('Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD in .env');
    }
    const email = rawEmail.toLowerCase();

    const hashedPassword = await bcrypt.hash(password, 10);

    console.log(`Checking for user with email: ${email}...`);

    const existingUser = await prisma.user.findUnique({
        where: { email }
    });

    // The app refuses an account without a centre: attach it to the first one
    const centre = await prisma.centre.findFirst({ orderBy: { createdAt: 'asc' } });
    if (!centre) console.log('No centre yet: restart the app once after this script.');

    if (existingUser) {
        console.log(`User found. Updating credentials and promoting to SUPER_ADMIN...`);
        await prisma.user.update({
            where: { id: existingUser.id },
            data: {
                email,
                password: hashedPassword,
                passwordChangedAt: new Date(), // closes the sessions opened before
                role: 'SUPER_ADMIN',
                ...(!existingUser.centreId && centre ? { centreId: centre.id } : {})
            }
        });
        console.log(`User ${email} successfully updated and promoted to SUPER_ADMIN.`);
    } else {
        console.log(`User not found. Creating new SUPER_ADMIN account...`);
        await prisma.user.create({
            data: {
                email,
                password: hashedPassword,
                name: 'Maintenance',
                role: 'SUPER_ADMIN',
                ...(centre ? { centreId: centre.id } : {})
            }
        });
        console.log(`SUPER_ADMIN account created successfully.`);
        console.log(`Email: ${email}`);
    }
}

main()
    .catch((e) => {
        console.error('Error running maintenance script:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
