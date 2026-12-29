// Pack: several subjects sold for one monthly price. The price is shared between the
// subjects in proportion to their usual prices, because groups, Mensualités and the
// parents' page work subject by subject. The shares always add up to the pack price.
export const splitPack = (prices: Record<string, number>, packPrice: number): Record<string, number> => {
    const keys = Object.keys(prices);
    if (!keys.length) return {};
    // Whole dirhams when possible, centimes otherwise
    const unit = Number.isInteger(packPrice) && packPrice >= keys.length ? 1 : 100;
    const total = Math.round(packPrice * unit);
    // Without a usual price for every subject there is no proportion to follow: equal shares
    const weights = keys.every(k => prices[k] > 0) ? keys.map(k => prices[k]) : keys.map(() => 1);
    const sum = weights.reduce((t, w) => t + w, 0);
    const shares = weights.map(w => Math.floor((total * w) / sum));
    let rest = total - shares.reduce((t, s) => t + s, 0);
    for (let i = 0; rest > 0; i = (i + 1) % keys.length, rest--) shares[i]++;
    return Object.fromEntries(keys.map((k, i) => [k, shares[i] / unit]));
};

// Written by the server on the registration (students.service.ts), read when reprinting
export const PACK_NOTE = '(Pack)';

export const packLabel = (names: string[]) => `Pack : ${names.join(' + ')}`;

// Existing dossier: what is left to pay this month. Same rule as chargeFor on the server
// (dossier.service.ts), which refuses the registration if the two do not agree.
export const chargeFor = (prices: Record<string, number>, paid: Record<string, number>, pack: boolean): number => {
    const keys = Object.keys(prices);
    const sum = (f: (k: string) => number) => Math.round(keys.reduce((t, k) => t + f(k), 0) * 100) / 100;
    return pack
        ? Math.max(0, Math.round((sum(k => prices[k]) - sum(k => paid[k] || 0)) * 100) / 100)
        : sum(k => Math.max(0, prices[k] - (paid[k] || 0)));
};
