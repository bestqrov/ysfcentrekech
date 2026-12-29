import api from './api';
import { setAccessToken, clearTokens } from '../store/useAuthStore';
import type { LoginRequest, LoginResponse, User } from '@/types';

// Login
export async function login(credentials: LoginRequest): Promise<LoginResponse> {
    const response = await api.post<{ success: boolean; data: LoginResponse }>('/auth/login', credentials);

    const { token, user } = response.data.data;

    // Store tokens
    setAccessToken(token);
    // Note: Backend doesn't provide separate refresh token yet
    // Using same token as refresh for now
    // setRefreshToken(token); // Removed as it doesn't exist

    return { token, user };
}

// Logout
export function logout() {
    clearTokens();
}

// Get current user
export async function getMe(): Promise<User> {
    const response = await api.get<{ success: boolean; data: User }>('/auth/me');
    return response.data.data;
}
