// Moroccan numbers: 06XXXXXXXX / 07XXXXXXXX -> 2126XXXXXXXX for wa.me
export const waNumber = (phone?: string | null) => {
    const d = String(phone || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.startsWith('212')) return d;
    if (d.startsWith('0')) return '212' + d.slice(1);
    return d;
};

export const waLink = (phone: string | null | undefined, text: string) => {
    const number = waNumber(phone);
    return number ? `https://wa.me/${number}?text=${encodeURIComponent(text)}` : null;
};
