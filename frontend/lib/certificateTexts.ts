import type { CertificateContent } from './certificates';

// Standard wording. Each centre can change it in Attestations › Textes.
// The rules (length, {…} to keep) are checked again in src/modules/certificates/certificates.texts.ts
export const DEFAULT_TEXTS = {
    titleSuccess: 'شهادة نجاح',
    titleParticipation: 'شهادة مشاركة',
    medalSuccess: 'نجاح',
    medalParticipation: 'مشاركة',
    introWaves: 'تُمنح هذه الشهادة إلى',
    introGeometric: 'يتشرف المركز بمنح هذه الشهادة إلى',
    cinF: 'الحاملة للبطاقة الوطنية رقم {cin}',
    cinM: 'الحامل للبطاقة الوطنية رقم {cin}',
    successF: 'تقديراً لإتمامها بنجاح تكوين',
    successM: 'تقديراً لإتمامه بنجاح تكوين',
    participationF: 'تقديراً لمشاركتها في تكوين',
    participationM: 'تقديراً لمشاركته في تكوين',
    mention: 'بميزة {mention}',
    hours: 'مدة التكوين {heures}',
    period: 'من {debut} إلى {fin}',
    periodStart: 'ابتداءً من {debut}',
    periodEnd: 'إلى غاية {fin}',
    signature: 'توقيع المدير وختم المركز',
    dateLabel: 'التاريخ',
    issuedOn: 'حُرّر في {date}',
    scan: 'امسح الرمز للتحقق',
    PASSABLE: 'مقبول',
    ASSEZ_BIEN: 'مستحسن',
    BIEN: 'حسن',
    TRES_BIEN: 'حسن جداً',
    EXCELLENT: 'ممتاز',
};
export type TextKey = keyof typeof DEFAULT_TEXTS;
export type CertificateTexts = Record<TextKey, string>;

export const withDefaults = (texts?: Partial<CertificateTexts> | null): CertificateTexts => ({ ...DEFAULT_TEXTS, ...(texts || {}) });

export interface TextField {
    key: TextKey;
    label: string;
    max: number;
    required?: boolean;
    needs?: string[];
    show?: Partial<CertificateContent>; // what the preview must display to see this text
}

const SUCCESS = { type: 'SUCCESS' } as const, PARTICIPATION = { type: 'PARTICIPATION' } as const;
const mention = (key: TextKey, label: string): TextField => ({ key, label, max: 20, required: true, show: { ...SUCCESS, mention: key } });

export const TEXT_GROUPS: { title: string; fields: TextField[] }[] = [
    {
        title: 'Titres', fields: [
            { key: 'titleSuccess', label: 'Titre, réussite', max: 30, required: true, show: SUCCESS },
            { key: 'titleParticipation', label: 'Titre, participation', max: 30, required: true, show: PARTICIPATION },
            { key: 'medalSuccess', label: 'Médaille, réussite', max: 12, show: SUCCESS },
            { key: 'medalParticipation', label: 'Médaille, participation', max: 12, show: PARTICIPATION },
        ],
    },
    {
        title: 'Phrases', fields: [
            { key: 'introWaves', label: 'Avant le nom (Vagues)', max: 90, show: { design: 'WAVES' } },
            { key: 'introGeometric', label: 'Avant le nom (Géométrique)', max: 90, show: { design: 'GEOMETRIC' } },
            { key: 'cinF', label: 'CIN, Mme', max: 90, needs: ['cin'], show: { gender: 'F' } },
            { key: 'cinM', label: 'CIN, M.', max: 90, needs: ['cin'], show: { gender: 'M' } },
            { key: 'successF', label: 'Réussite, Mme', max: 90, show: { ...SUCCESS, gender: 'F' } },
            { key: 'successM', label: 'Réussite, M.', max: 90, show: { ...SUCCESS, gender: 'M' } },
            { key: 'participationF', label: 'Participation, Mme', max: 90, show: { ...PARTICIPATION, gender: 'F' } },
            { key: 'participationM', label: 'Participation, M.', max: 90, show: { ...PARTICIPATION, gender: 'M' } },
        ],
    },
    {
        title: 'Durée et mention', fields: [
            { key: 'hours', label: 'Durée', max: 60, needs: ['heures'] },
            { key: 'mention', label: 'Phrase de la mention', max: 60, needs: ['mention'], show: SUCCESS },
            { key: 'period', label: 'Début et fin connus', max: 60, needs: ['debut', 'fin'] },
            { key: 'periodStart', label: 'Début seulement', max: 60, needs: ['debut'], show: { endDate: null } },
            { key: 'periodEnd', label: 'Fin seulement', max: 60, needs: ['fin'], show: { startDate: null } },
        ],
    },
    {
        title: 'Bas de page', fields: [
            { key: 'signature', label: 'Signature', max: 40 },
            { key: 'scan', label: 'Sous le code QR', max: 40 },
            { key: 'dateLabel', label: 'Date (Vagues)', max: 40, show: { design: 'WAVES' } },
            { key: 'issuedOn', label: 'Date (Géométrique)', max: 40, needs: ['date'], show: { design: 'GEOMETRIC' } },
        ],
    },
    {
        title: 'Mentions', fields: [
            mention('PASSABLE', 'Passable'), mention('ASSEZ_BIEN', 'Assez bien'), mention('BIEN', 'Bien'), mention('TRES_BIEN', 'Très bien'), mention('EXCELLENT', 'Excellent'),
        ],
    },
];
export const TEXT_FIELDS = TEXT_GROUPS.flatMap(g => g.fields);

export const textProblem = (f: TextField, value: string): string => {
    if (!value.trim()) return f.required ? 'Ce texte est requis' : '';
    const missing = f.needs?.find(n => !value.includes(`{${n}}`));
    return missing ? `Gardez {${missing}} : il est remplacé automatiquement` : '';
};
