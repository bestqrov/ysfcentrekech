import { AsyncLocalStorage } from 'async_hooks';

// Multi-centre: the centre the current request works for.
//
// It is set once per request (auth middleware for logged-in users, the token
// lookup for public parent / teacher links) and every Prisma query made while
// handling that request is then limited to this centre automatically — see the
// extension in ./database.ts. Code outside a request (startup jobs, scripts,
// login by email, public token lookups) runs without a centre and sees all data.
export interface TenantContext {
    centreId: string;
}

export const tenantStorage = new AsyncLocalStorage<TenantContext>();

export const currentCentreId = (): string | undefined => tenantStorage.getStore()?.centreId;

// Run fn for one centre (used by jobs that loop over centres)
export const runForCentre = <T>(centreId: string, fn: () => Promise<T>): Promise<T> =>
    tenantStorage.run({ centreId }, fn);
