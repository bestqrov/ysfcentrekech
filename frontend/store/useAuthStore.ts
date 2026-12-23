// store/useAuthStore.ts
import { create } from 'zustand';
import { User } from '../types';

// The centre (school) of the logged-in account: trial days left and access
export type CentreInfo = {
    id: string;
    name: string;
    status: 'TRIAL' | 'ACTIVE' | 'SUSPENDED';
    trialEndsAt?: string | null;
    daysLeft: number | null;
    access: { ok: boolean; reason: string };
};

export type SignupInput = { centreName: string; name: string; email: string; password: string; phone?: string; city?: string };

type AuthState = {
    user: User | null;
    centre: CentreInfo | null;
    accessToken: string | null;
    loading: boolean;
    setUser: (u: User | null) => void;
    setAccessToken: (t: string | null) => void;
    login: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
    signup: (input: SignupInput) => Promise<{ success: boolean; message?: string }>;
    logout: () => void;
    getMe: () => Promise<void>;
    loadCentre: () => Promise<void>;
};

// Old pages kept some lists in the browser. When another centre logs in on the
// same computer, drop them so nothing from the previous centre shows up.
const LEGACY_LOCAL_KEYS = ['receipts', 'groups', 'professors', 'salary-payments', 'monthly-attendance', 'rooms'];
const refreshSchoolProfile = () => {
    import('../hooks/useSchoolProfile').then(m => m.fetchSchoolProfile(true)).catch(() => { });
};
const rememberCentre = (centreId?: string | null) => {
    if (typeof window === 'undefined' || !centreId) return;
    const previous = localStorage.getItem('centreId');
    if (previous && previous !== centreId) LEGACY_LOCAL_KEYS.forEach(k => localStorage.removeItem(k));
    localStorage.setItem('centreId', centreId);
};

let _accessToken: string | null = null;

export const getAccessToken = () => _accessToken;
export const setAccessToken = (t: string | null) => {
    _accessToken = t;
    if (typeof window !== 'undefined') {
        if (t) localStorage.setItem('accessToken', t);
        else localStorage.removeItem('accessToken');
    }
};
export const clearTokens = () => {
    _accessToken = null;
    if (typeof window !== 'undefined') {
        localStorage.removeItem('accessToken');
    }
};

// Initialize token from localStorage
if (typeof window !== 'undefined') {
    _accessToken = localStorage.getItem('accessToken');
}

export const useAuthStore = create<AuthState>((set, get) => ({
    user: null,
    centre: null,
    accessToken: _accessToken,
    // If a token is already stored, we still need to verify it via getMe()
    // before we know whether the user is authenticated — start in a loading
    // state so route guards wait instead of redirecting to /login too early.
    loading: !!_accessToken,
    setUser: (u) => set({ user: u }),
    setAccessToken: (t) => { setAccessToken(t); set({ accessToken: t }); },
    login: async (email, password) => {
        try {
            set({ loading: true });
            // Use the axios instance which has baseURL configured
            const { default: api } = await import('../lib/api');

            console.log('Logging in with:', email);

            const res = await api.post('/auth/login', { email, password });
            const data = res.data;

            console.log('Login success:', data);

            // Adapted for backend response: { success: true, data: { token, user } }
            const token = data.data?.token || data.accessToken;
            const user = data.data?.user || data.user;

            const centre = data.data?.centre || null;
            rememberCentre(centre?.id);
            setAccessToken(token);
            set({ user: user, centre, accessToken: token });
            refreshSchoolProfile();
            return { success: true };
        } catch (err: any) {
            console.error('Login error details:', err);
            const msg = err.response?.data?.message || err.response?.data?.error || err.message || 'Network error';
            return { success: false, message: msg };
        } finally { set({ loading: false }); }
    },
    signup: async (input) => {
        try {
            set({ loading: true });
            const { default: api } = await import('../lib/api');
            const res = await api.post('/auth/signup', input);
            const { token, user, centre } = res.data.data;
            rememberCentre(centre?.id);
            setAccessToken(token);
            set({ user, centre, accessToken: token });
            refreshSchoolProfile();
            return { success: true };
        } catch (err: any) {
            return { success: false, message: err.response?.data?.error || err.response?.data?.message || 'Erreur réseau' };
        } finally { set({ loading: false }); }
    },
    loadCentre: async () => {
        try {
            const { default: api } = await import('../lib/api');
            const centre = (await api.get('/auth/centre')).data.data;
            rememberCentre(centre?.id);
            set({ centre });
        } catch { /* banner simply not shown */ }
    },
    logout: () => {
        clearTokens();
        set({ user: null, centre: null, accessToken: null });
        if (typeof window !== 'undefined') {
            window.location.href = '/login';
        }
    },
    getMe: async () => {
        try {
            const { default: api } = await import('../lib/api');
            const res = await api.get('/auth/me');
            if (res.data.success) {
                set({ user: res.data.data });
                get().loadCentre();
            }
        } catch (err) {
            console.error('Failed to fetch user profile:', err);
            // If fetching profile fails (e.g. 401), logout
            get().logout();
        } finally {
            set({ loading: false });
        }
    }
}));

// Initialize user if token exists
if (_accessToken) {
    useAuthStore.getState().getMe();
}


export default useAuthStore;
