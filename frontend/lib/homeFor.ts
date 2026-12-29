// Dashboard of each role (where a user lands after login)
export const homeFor = (role?: string | null) =>
    role === 'SUPER_ADMIN' ? '/comptes'
        : role === 'ADMIN' ? '/admin'
        : role === 'SECRETARY' ? '/secretary'
        : role === 'TEACHER' ? '/teacher'
        : '/login';
