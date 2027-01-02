import prisma from '../config/database';
import { centreSummary, mainCentreId } from '../modules/centres/centres.service';
import { comparePassword, hashPassword } from '../utils/bcrypt';
import { generateToken } from '../utils/jwt';
import { effectivePermissions } from '../utils/secretaryPermissions';

interface LoginData {
    email: string;
    password: string;
}

// Compared when the address is unknown: the answer takes the same time, so nobody
// can find out which addresses have an account
const nobody = hashPassword('no such account');

export const loginUser = async (data: LoginData) => {
    const { email, password } = data;

    // Find user by email (case-insensitive)
    const user = await prisma.user.findUnique({
        where: { email: email.toLowerCase() },
    });

    if (!user) {
        await comparePassword(password, await nobody);
        throw new Error('Invalid email or password');
    }

    // Verify password
    const isPasswordValid = await comparePassword(password, user.password);

    if (!isPasswordValid) {
        throw new Error('Invalid email or password');
    }

    // Accounts of another centre (old public sign-up) are not accepted
    if (user.centreId && user.centreId !== await mainCentreId()) {
        throw new Error('Invalid email or password');
    }

    // Generate JWT token
    const token = generateToken({
        id: user.id,
        email: user.email,
        role: user.role,
        name: user.name,
    });

    return {
        token,
        user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            ...(user.role === 'SECRETARY' ? { permissions: effectivePermissions(user.permissions) } : {}),
        },
        centre: user.centreId ? await centreSummary(user.centreId) : null,
    };
};
