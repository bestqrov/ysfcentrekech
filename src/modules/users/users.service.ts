import prisma from '../../config/database';
import { emailOf, passwordOf } from '../../utils/validate';
import { hashPassword } from '../../utils/bcrypt';
import { UserRole } from '@prisma/client';
import { forgetUser } from '../../middlewares/auth.middleware';
import { effectivePermissions, sanitizePermissions } from '../../utils/secretaryPermissions';

interface CreateUserData {
    email: string;
    password: string;
    name: string;
    role: UserRole;
}

interface UpdateUserData {
    email?: string;
    password?: string;
    name?: string;
    role?: UserRole;
}

// The SUPER_ADMIN (maintenance) account is private: it is created only by
// scripts/setup-super-admin.js and is invisible to every other user.
const HIDDEN_ROLE: UserRole = 'SUPER_ADMIN';
// Teacher logins are created from the Teachers page (linked to a Teacher record)
const MANAGED_ELSEWHERE: UserRole[] = ['SUPER_ADMIN', 'TEACHER'];

const nameOf = (v: unknown) => {
    const name = typeof v === 'string' ? v.trim() : '';
    if (!name || name.length > 120) throw new Error('Nom invalide');
    return name;
};

// The school always keeps one admin account
const keepOneAdmin = async (id: string) => {
    if (!(await prisma.user.count({ where: { role: 'ADMIN', id: { not: id } } }))) throw new Error("C'est le seul compte administrateur : il doit rester");
};

export const createUser = async (data: CreateUserData) => {
    const email = emailOf(data.email);
    const password = passwordOf(data.password);
    const { role } = data;
    const name = nameOf(data.name);

    if (MANAGED_ELSEWHERE.includes(role)) {
        throw new Error('Invalid role');
    }

    // Check if email already exists
    const existingUser = await prisma.user.findUnique({
        where: { email },
    });

    if (existingUser) {
        throw new Error('Cet e-mail est déjà utilisé');
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create user
    const user = await prisma.user.create({
        data: {
            email,
            password: hashedPassword,
            name,
            role,
        },
        select: {
            id: true,
            email: true,
            name: true,
            role: true,
            createdAt: true,
        },
    });

    return user;
};

export const getAllUsers = async () => {
    const users = await prisma.user.findMany({
        where: { role: { notIn: MANAGED_ELSEWHERE } },
        select: {
            id: true,
            email: true,
            name: true,
            role: true,
            avatar: true,
            gsm: true,
            whatsapp: true,
            address: true,
            schoolLevel: true,
            certification: true,
            createdAt: true,
        },
        orderBy: {
            createdAt: 'desc',
        },
    });

    return users;
};

export const getUserById = async (id: string) => {
    const user = await prisma.user.findUnique({
        where: { id },
        select: {
            id: true,
            email: true,
            name: true,
            role: true,
            avatar: true,
            gsm: true,
            whatsapp: true,
            address: true,
            schoolLevel: true,
            certification: true,
            createdAt: true,
        },
    });

    if (!user || user.role === HIDDEN_ROLE) {
        throw new Error('User not found');
    }

    return user;
};

export const updateUser = async (id: string, data: UpdateUserData, byUserId?: string) => {
    // Check if user exists
    const existingUser = await prisma.user.findUnique({
        where: { id },
    });

    if (!existingUser || MANAGED_ELSEWHERE.includes(existingUser.role)) {
        throw new Error('User not found');
    }
    if (data.role && data.role !== existingUser.role && existingUser.role === 'ADMIN') {
        if (id === byUserId) throw new Error('Vous ne pouvez pas changer votre propre rôle');
        await keepOneAdmin(id);
    }
    if (data.name !== undefined) data.name = nameOf(data.name);

    if (data.role && MANAGED_ELSEWHERE.includes(data.role)) {
        throw new Error('Invalid role');
    }

    // If email is being updated, check for duplicates
    if (data.email) {
        data.email = emailOf(data.email);
    }

    if (data.email && data.email !== existingUser.email) {
        const emailExists = await prisma.user.findUnique({
            where: { email: data.email },
        });

        if (emailExists) {
            throw new Error('Cet e-mail est déjà utilisé');
        }
    }

    // Hash password if it's being updated
    const updateData: any = { ...data };
    delete updateData.password;
    if (data.password) {
        updateData.password = await hashPassword(passwordOf(data.password));
        updateData.passwordChangedAt = new Date(); // logs out the other devices
    }

    const user = await prisma.user.update({
        where: { id },
        data: updateData,
        select: {
            id: true,
            email: true,
            name: true,
            role: true,
            avatar: true,
            gsm: true,
            whatsapp: true,
            address: true,
            schoolLevel: true,
            certification: true,
            createdAt: true,
        },
    });

    forgetUser(id);
    return user;
};

export const deleteUser = async (id: string, byUserId?: string) => {
    if (id === byUserId) throw new Error('Vous ne pouvez pas supprimer votre propre compte');
    // Check if user exists
    const existingUser = await prisma.user.findUnique({
        where: { id },
    });

    if (!existingUser || MANAGED_ELSEWHERE.includes(existingUser.role)) {
        throw new Error('User not found');
    }
    if (existingUser.role === 'ADMIN') await keepOneAdmin(id);

    await prisma.user.delete({
        where: { id },
    });

    forgetUser(id);
    return { message: 'User deleted successfully' };
};

// Secretary-specific functions
export const getSecretaries = async () => {
    const secretaries = await prisma.user.findMany({
        where: { role: 'SECRETARY' },
        select: {
            id: true,
            email: true,
            name: true,
            role: true,
            avatar: true,
            gsm: true,
            whatsapp: true,
            address: true,
            schoolLevel: true,
            certification: true,
            permissions: true,
            salary: true,
            createdAt: true,
        },
        orderBy: {
            createdAt: 'desc',
        },
    });

    return secretaries.map((sec) => ({ ...sec, permissions: effectivePermissions(sec.permissions) }));
};

export const updateSecretary = async (id: string, data: {
    email?: string;
    password?: string;
    name?: string;
    avatar?: string;
    gsm?: string;
    whatsapp?: string;
    address?: string;
    schoolLevel?: string;
    certification?: string;
    permissions?: unknown;
    salary?: number | null;
}) => {
    // Check if user exists and is a secretary
    const existingUser = await prisma.user.findUnique({
        where: { id },
    });

    if (!existingUser) {
        throw new Error('Secretary not found');
    }

    if (existingUser.role !== 'SECRETARY') {
        throw new Error('User is not a secretary');
    }

    // If email is being updated, check for duplicates
    if (data.email) {
        data.email = emailOf(data.email);
    }

    if (data.email && data.email !== existingUser.email) {
        const emailExists = await prisma.user.findUnique({
            where: { email: data.email },
        });

        if (emailExists) {
            throw new Error('Cet e-mail est déjà utilisé');
        }
    }

    // Hash password if it's being updated
    const updateData: any = { ...data };
    if (data.permissions !== undefined) {
        updateData.permissions = sanitizePermissions(data.permissions);
    } else {
        delete updateData.permissions;
    }
    delete updateData.password;
    if (data.password) {
        updateData.password = await hashPassword(passwordOf(data.password));
        updateData.passwordChangedAt = new Date(); // logs out the other devices
    }

    const secretary = await prisma.user.update({
        where: { id },
        data: updateData,
        select: {
            id: true,
            email: true,
            name: true,
            role: true,
            avatar: true,
            gsm: true,
            whatsapp: true,
            address: true,
            schoolLevel: true,
            certification: true,
            permissions: true,
            salary: true,
            createdAt: true,
        },
    });

    forgetUser(id);
    return { ...secretary, permissions: effectivePermissions(secretary.permissions) };
};

