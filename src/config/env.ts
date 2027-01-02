import dotenv from 'dotenv';

dotenv.config();

export const env = {
    DATABASE_URL: process.env.DATABASE_URL || process.env.MONGODB_URI || '',
    PORT: parseInt(process.env.PORT || '3000', 10),
    NODE_ENV: process.env.NODE_ENV || 'development',
    JWT_SECRET: process.env.JWT_SECRET || '',
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
    FRONTEND_URL: process.env.FRONTEND_URL || 'https://inja.morosmartcitys.com',
    TRUST_PROXY: parseInt(process.env.TRUST_PROXY || '1', 10), // number of reverse proxies in front of the app
    // Sending e-mails (optional: without it the super admin copies the links or uses WhatsApp)
    SMTP_HOST: process.env.SMTP_HOST || '',
    SMTP_PORT: parseInt(process.env.SMTP_PORT || '465', 10),
    SMTP_USER: process.env.SMTP_USER || '',
    SMTP_PASS: process.env.SMTP_PASS || '',
    MAIL_FROM: process.env.MAIL_FROM || process.env.SMTP_USER || '',
    // Backups: a folder that survives deploys (Coolify: Persistent Storage), and the key that encrypts them
    BACKUP_DIR: process.env.BACKUP_DIR || 'backups',
    BACKUP_KEY: process.env.BACKUP_KEY || '',
    PROXY_TARGET: process.env.PROXY_TARGET || 'http://127.0.0.1:3001',
};

// Validate required environment variables
const skipDbCheck = process.env.SKIP_DB_CHECK === 'true';

if (!env.DATABASE_URL && !skipDbCheck) {
    console.error('\n❌ ERROR: DATABASE_URL (or MONGODB_URI) is missing!');
    console.error('Please set DATABASE_URL or MONGODB_URI in your environment variables.');
    console.error('Example: DATABASE_URL="mongodb+srv://user:password@cluster.mongodb.net/school_management"\n');
    throw new Error('DATABASE_URL or MONGODB_URI is required in environment variables. If you want to skip this check (e.g. during build), set SKIP_DB_CHECK=true');
}

if (!env.JWT_SECRET && !skipDbCheck) {
    console.error('\n❌ ERROR: JWT_SECRET is missing!');
    console.error('Please set a secure, random JWT_SECRET in your environment variables.\n');
    throw new Error('JWT_SECRET is required in environment variables. If you want to skip this check (e.g. during build), set SKIP_DB_CHECK=true');
}

if (env.JWT_SECRET && env.JWT_SECRET.length < 32) {
    console.warn('⚠️  JWT_SECRET is short: use at least 32 random characters.');
}
