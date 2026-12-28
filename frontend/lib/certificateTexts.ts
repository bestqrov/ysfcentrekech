import type { CertificateDesign } from './certificateDesigns';
import type { CertificateContent } from './certificates';
import type { StyleKey } from './certificateStyles';

// Standard wording. Each centre can change it in Attestations › Textes.
// The rules (length, {…} to keep) are checked again in src/modules/certificates/certificates.texts.ts
const AR = {
    titleSuccess: 'شهادة نجاح',
    titleParticipation: 'شهادة مشاركة',
    titleAppreciation: 'شهادة تقدير',
    medalSuccess: 'نجاح',
    medalParticipation: 'مشاركة',
    medalAppreciation: 'تقدير',
    introWaves: 'تُمنح هذه الشهادة إلى',
    introGeometric: 'يتشرف المركز بمنح هذه الشهادة إلى',
    cinF: 'الحاملة للبطاقة الوطنية رقم {cin}',
    cinM: 'الحامل للبطاقة الوطنية رقم {cin}',
    successF: 'تقديراً لإتمامها بنجاح تكوين',
    successM: 'تقديراً لإتمامه بنجاح تكوين',
    participationF: 'تقديراً لمشاركتها في تكوين',
    participationM: 'تقديراً لمشاركته في تكوين',
    appreciationF: 'تقديراً لمجهوداتها المتميزة في',
    appreciationM: 'تقديراً لمجهوداته المتميزة في',
    mention: 'بميزة {mention}',
    hours: 'مدة التكوين {heures}',
    period: 'من {debut} إلى {fin}',
    periodStart: 'ابتداءً من {debut}',
    periodEnd: 'إلى غاية {fin}',
    signature: 'توقيع المدير وختم المركز',
    dateLabel: 'التاريخ',
    issuedOn: 'حُرّر في {date}',
    scan: 'امسح الرمز للتحقق',
    schoolTitle: 'شهادة إنجاز',
    schoolIntro: 'تشهد المؤسسة أن',
    schoolSentence: 'قد اجتاز الاختبار بنجاح ومُنح شهادة في',
    schoolSignature: 'المدير',
    schoolPlace: 'حُرّر بـ {ville}،',
    schoolDate: 'في {date}',
    PASSABLE: 'مقبول',
    ASSEZ_BIEN: 'مستحسن',
    BIEN: 'حسن',
    TRES_BIEN: 'حسن جداً',
    EXCELLENT: 'ممتاز',
};
export type TextKey = keyof typeof AR;
// and, for the texts whose font or size was changed, their style
export type CertificateTexts = Record<TextKey, string> & Partial<Record<StyleKey, string>>;

const FR: CertificateTexts = {
    titleSuccess: 'Attestation de réussite', titleParticipation: 'Attestation de participation', titleAppreciation: 'Certificat de mérite',
    medalSuccess: 'Réussite', medalParticipation: 'Participation', medalAppreciation: 'Mérite',
    introWaves: 'Cette attestation est décernée à', introGeometric: "Le centre a l'honneur de décerner cette attestation à",
    cinF: 'Titulaire de la CIN n° {cin}', cinM: 'Titulaire de la CIN n° {cin}',
    successF: 'pour avoir suivi avec succès la formation', successM: 'pour avoir suivi avec succès la formation',
    participationF: 'pour sa participation à la formation', participationM: 'pour sa participation à la formation',
    appreciationF: 'en reconnaissance de ses efforts remarquables', appreciationM: 'en reconnaissance de ses efforts remarquables',
    mention: 'Mention : {mention}', hours: 'Durée : {heures}', period: 'du {debut} au {fin}', periodStart: 'à partir du {debut}', periodEnd: "jusqu'au {fin}",
    signature: 'Signature et cachet du centre', dateLabel: 'Date', issuedOn: 'Fait le {date}', scan: 'Scannez pour vérifier',
    schoolTitle: 'CERTIFICAT DE RÉUSSITE', schoolIntro: 'NOUS CERTIFIONS QUE', schoolSentence: 'a réussi le test et a obtenu un certificat en',
    schoolSignature: 'Le directeur', schoolPlace: 'Fait à {ville},', schoolDate: 'le {date}',
    PASSABLE: 'Passable', ASSEZ_BIEN: 'Assez bien', BIEN: 'Bien', TRES_BIEN: 'Très bien', EXCELLENT: 'Excellent',
};
const EN: CertificateTexts = {
    titleSuccess: 'Certificate of Achievement', titleParticipation: 'Certificate of Participation', titleAppreciation: 'Certificate of Appreciation',
    medalSuccess: 'Success', medalParticipation: 'Participant', medalAppreciation: 'Award',
    introWaves: 'This certificate is presented to', introGeometric: 'This certificate is proudly presented to',
    cinF: 'National ID No. {cin}', cinM: 'National ID No. {cin}',
    successF: 'for successfully completing the course', successM: 'for successfully completing the course',
    participationF: 'for taking part in the course', participationM: 'for taking part in the course',
    appreciationF: 'in recognition of her outstanding efforts', appreciationM: 'in recognition of his outstanding efforts',
    mention: 'Grade: {mention}', hours: 'Duration: {heures}', period: 'from {debut} to {fin}', periodStart: 'from {debut}', periodEnd: 'until {fin}',
    signature: 'Signature and stamp', dateLabel: 'Date', issuedOn: 'Issued on {date}', scan: 'Scan to verify',
    // Word for word from the model of the school
    schoolTitle: 'CERTIFICATE OF ACHIEVEMENT', schoolIntro: 'THIS CERTIFIES THAT', schoolSentence: 'Has successfully completed the test and was awarded a certificate in',
    schoolSignature: 'Director', schoolPlace: 'Done at {ville},', schoolDate: 'on {date}',
    PASSABLE: 'Pass', ASSEZ_BIEN: 'Fairly good', BIEN: 'Good', TRES_BIEN: 'Very good', EXCELLENT: 'Excellent',
};

export const LANGUAGES = { AR: { label: 'Arabe', inWords: 'en arabe' }, FR: { label: 'Français', inWords: 'en français' }, EN: { label: 'Anglais', inWords: 'en anglais' } } as const;
export type Language = keyof typeof LANGUAGES;
export const LANGUAGE_IDS = Object.keys(LANGUAGES) as Language[];
export type AllTexts = Record<Language, Partial<CertificateTexts>>;

export const DEFAULT_TEXTS: Record<Language, CertificateTexts> = { AR, FR, EN };
export const withDefaults = (texts?: Partial<CertificateTexts> | null, language: Language = 'AR'): CertificateTexts => ({ ...DEFAULT_TEXTS[language], ...(texts || {}) });
export const dirOf = (language: Language = 'AR') => (language === 'AR' ? 'rtl' : 'ltr');

export interface TextField {
    key: TextKey;
    label: string;
    max: number;
    required?: boolean;
    needs?: string[];
    designs?: CertificateDesign[]; // the only ones that print it; absent = all
    show?: Partial<CertificateContent>; // what the preview must display to see this text
}

const SUCCESS = { type: 'SUCCESS' } as const, PARTICIPATION = { type: 'PARTICIPATION' } as const, APPRECIATION = { type: 'APPRECIATION' } as const;
const SCHOOL = { designs: ['SCHOOL'] as CertificateDesign[], show: { type: 'TEST' } as const };
const mention = (key: TextKey, label: string): TextField => ({ key, label, max: 20, required: true, show: { ...SUCCESS, mention: key } });

export const TEXT_GROUPS: { title: string; fields: TextField[] }[] = [
    {
        title: 'Titres', fields: [
            { key: 'titleSuccess', label: 'Titre, réussite', max: 40, required: true, show: SUCCESS },
            { key: 'titleParticipation', label: 'Titre, participation', max: 40, required: true, show: PARTICIPATION },
            { key: 'titleAppreciation', label: 'Titre, appréciation', max: 40, required: true, show: APPRECIATION },
            { key: 'medalSuccess', label: 'Médaille, réussite', max: 14, show: SUCCESS },
            { key: 'medalParticipation', label: 'Médaille, participation', max: 14, show: PARTICIPATION },
            { key: 'medalAppreciation', label: 'Médaille, appréciation', max: 14, show: APPRECIATION },
        ],
    },
    {
        title: 'Phrases', fields: [
            { key: 'introWaves', label: 'Avant le nom (Vagues)', max: 90, designs: ['WAVES'] },
            { key: 'introGeometric', label: 'Avant le nom (autres modèles)', max: 90, designs: ['GEOMETRIC', 'ELEGANT', 'CRIMSON', 'ROYAL', 'BURGUNDY'] },
            { key: 'cinF', label: 'CIN, Mme', max: 90, needs: ['cin'], show: { gender: 'F' } },
            { key: 'cinM', label: 'CIN, M.', max: 90, needs: ['cin'], show: { gender: 'M' } },
            { key: 'successF', label: 'Réussite, Mme', max: 90, show: { ...SUCCESS, gender: 'F' } },
            { key: 'successM', label: 'Réussite, M.', max: 90, show: { ...SUCCESS, gender: 'M' } },
            { key: 'participationF', label: 'Participation, Mme', max: 90, show: { ...PARTICIPATION, gender: 'F' } },
            { key: 'participationM', label: 'Participation, M.', max: 90, show: { ...PARTICIPATION, gender: 'M' } },
            { key: 'appreciationF', label: 'Appréciation, Mme', max: 90, show: { ...APPRECIATION, gender: 'F' } },
            { key: 'appreciationM', label: 'Appréciation, M.', max: 90, show: { ...APPRECIATION, gender: 'M' } },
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
            { key: 'dateLabel', label: 'Date (Vagues, Élégant, Bordeaux)', max: 40, designs: ['WAVES', 'ELEGANT', 'BURGUNDY'] },
            { key: 'issuedOn', label: 'Date (Géométrique, Rouge et or, Violet)', max: 40, needs: ['date'], designs: ['GEOMETRIC', 'CRIMSON', 'ROYAL'] },
        ],
    },
    {
        title: "Modèle de l'école", fields: [
            { key: 'schoolTitle', label: 'Titre', max: 40, required: true, ...SCHOOL },
            { key: 'schoolIntro', label: 'Avant le nom', max: 40, ...SCHOOL },
            { key: 'schoolSentence', label: 'Après le nom', max: 90, ...SCHOOL },
            { key: 'schoolSignature', label: 'Signature', max: 40, ...SCHOOL },
            { key: 'schoolPlace', label: 'Lieu', max: 80, ...SCHOOL },
            { key: 'schoolDate', label: 'Date', max: 40, needs: ['date'], ...SCHOOL },
        ],
    },
    {
        title: 'Mentions', fields: [
            mention('PASSABLE', 'Passable'), mention('ASSEZ_BIEN', 'Assez bien'), mention('BIEN', 'Bien'), mention('TRES_BIEN', 'Très bien'), mention('EXCELLENT', 'Excellent'),
        ],
    },
];
export const TEXT_FIELDS = TEXT_GROUPS.flatMap(g => g.fields);

// The texts that one certificate really prints
export const printedFields = (c: Pick<CertificateContent, 'type' | 'design' | 'hours' | 'startDate' | 'endDate'> & { genders: string[]; mentions: string[]; withCin: boolean }) => {
    const needs: Partial<Record<TextKey, boolean>> = {
        cinF: c.withCin, cinM: c.withCin, hours: !!c.hours, mention: c.mentions.length > 0,
        period: !!(c.startDate && c.endDate), periodStart: !!c.startDate && !c.endDate, periodEnd: !c.startDate && !!c.endDate,
    };
    // The school's model has its own texts
    if (c.design === 'SCHOOL') return TEXT_FIELDS.filter(f => f.designs?.includes('SCHOOL') || f.key === 'scan');
    return TEXT_FIELDS.filter(f => (!f.show?.type || f.show.type === c.type) && (!f.show?.gender || c.genders.includes(f.show.gender)) && (!f.show?.mention || c.mentions.includes(f.show.mention))
        && (!f.designs || f.designs.includes(c.design)) && needs[f.key] !== false);
};

// Ready-made occasions for APPRECIATION; everything can be changed afterwards
export const OCCASIONS: { label: string; texts: Record<Language, { title: string; phrase: string; occasion: string }> }[] = [
    {
        label: 'Excellence', texts: {
            AR: { title: 'شهادة تفوق', phrase: 'تقديراً للنتائج المتميزة', occasion: 'التفوق الدراسي' },
            FR: { title: "Certificat d'excellence", phrase: 'pour ses résultats remarquables', occasion: 'Excellence scolaire' },
            EN: { title: 'Certificate of Excellence', phrase: 'for outstanding results', occasion: 'Academic Excellence' },
        },
    },
    {
        label: "Fête de fin d'année", texts: {
            AR: { title: 'شهادة تقدير', phrase: 'بمناسبة', occasion: 'حفل نهاية السنة' },
            FR: { title: 'Certificat de mérite', phrase: "à l'occasion de", occasion: "La fête de fin d'année" },
            EN: { title: 'Certificate of Appreciation', phrase: 'on the occasion of', occasion: 'The End-of-Year Celebration' },
        },
    },
    {
        label: 'Assiduité', texts: {
            AR: { title: 'شهادة تقدير', phrase: 'تقديراً لحسن السلوك', occasion: 'الانضباط والمواظبة' },
            FR: { title: 'Certificat de mérite', phrase: 'pour sa conduite exemplaire', occasion: 'Assiduité et discipline' },
            EN: { title: 'Certificate of Appreciation', phrase: 'for exemplary conduct', occasion: 'Attendance and Discipline' },
        },
    },
    {
        label: 'Concours', texts: {
            AR: { title: 'شهادة تقدير', phrase: 'تقديراً للمشاركة المتميزة في', occasion: 'المسابقة الثقافية' },
            FR: { title: 'Certificat de mérite', phrase: 'pour sa brillante participation au', occasion: 'Concours culturel' },
            EN: { title: 'Certificate of Appreciation', phrase: 'for outstanding participation in', occasion: 'The Cultural Contest' },
        },
    },
];

export const textProblem = (f: TextField, value: string): string => {
    if (!value.trim()) return f.required ? 'Ce texte est requis' : '';
    const missing = f.needs?.find(n => !value.includes(`{${n}}`));
    return missing ? `Gardez {${missing}} : il est remplacé automatiquement` : '';
};
