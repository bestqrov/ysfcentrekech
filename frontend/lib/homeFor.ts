// Dashboard of each role (where a user lands after login)
export const homeFor = (role?: string | null) =>
    role === 'ADMIN' || role === 'SUPER_ADMIN' ? '/admin'
        : role === 'SECRETARY' ? '/secretary'
        : role === 'TEACHER' ? '/teacher'
        : '/login';
