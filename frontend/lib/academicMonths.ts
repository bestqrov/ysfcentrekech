const MONTH_LABELS: Record<string, string> = {
    '01': 'Janvier', '02': 'Février', '03': 'Mars', '04': 'Avril',
    '05': 'Mai', '06': 'Juin', '07': 'Juillet', '08': 'Août',
    '09': 'Septembre', '10': 'Octobre', '11': 'Novembre', '12': 'Décembre',
};

export function getAcademicMonths(): string[] {
    const now = new Date();
    const startYear = now.getMonth() < 8 ? now.getFullYear() - 1 : now.getFullYear();

    const months: string[] = [];
    for (let i = 0; i < 10; i++) {
        const monthIndex = (8 + i) % 12;
        const year = monthIndex >= 8 ? startYear : startYear + 1;
        months.push(`${year}-${String(monthIndex + 1).padStart(2, '0')}`);
    }
    return months;
}

export function formatMonth(month: string): string {
    const [year, m] = month.split('-');
    return `${MONTH_LABELS[m] || m} ${year}`;
}

export function getCurrentAcademicMonth(): string {
    const months = getAcademicMonths();
    const now = new Date();
    const current = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return months.includes(current) ? current : months[0];
}
