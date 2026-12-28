import QRCode from 'qrcode';
import api from './api';
import { absoluteAssetUrl, DEFAULT_LOGO_PATH } from './branding';
import { ART, CertificateDesign, DESIGNS, esc, fit, widthOf } from './certificateDesigns';
import { familyOf, fitStyledTexts, FONT_FACES, readStyle, Styled, TALL } from './certificateStyles';
import { AllTexts, CertificateTexts, dirOf, Language, TextKey, withDefaults } from './certificateTexts';

export type { CertificateDesign };
// SUCCESS and PARTICIPATION: a training. APPRECIATION: any student, any occasion. TEST: the school's own model
export type CertificateType = 'SUCCESS' | 'PARTICIPATION' | 'APPRECIATION' | 'TEST';
export type Gender = 'F' | 'M';

// What is printed on the paper
export interface CertificateContent {
    type: CertificateType;
    design: CertificateDesign;
    studentName: string;
    gender?: Gender | null; // TEST does not need it
    cin?: string | null;
    trainingName: string; // or the occasion
    hours?: number | null;
    startDate?: string | null; // YYYY-MM-DD
    endDate?: string | null;
    mention?: string | null;
    issuedOn: string;
    number: string;
    token?: string; // absent in the preview, before it is issued
    language?: Language | null; // absent = Arabic
    image?: string | null; // picture next to the logo
    texts?: Partial<CertificateTexts> | null; // what differs from the standard wording of that language
}

export interface Certificate extends CertificateContent {
    id: string;
    token: string;
    studentId: string;
    inscriptionId?: string | null;
    category: string;
    imageId?: string | null;
    issuedByName?: string | null;
    revokedAt?: string | null;
    createdAt: string;
}

export const TYPE_LABELS: Record<CertificateType, { fr: string; ar: string }> = {
    SUCCESS: { fr: 'Réussite', ar: 'شهادة نجاح' },
    PARTICIPATION: { fr: 'Participation', ar: 'شهادة مشاركة' },
    APPRECIATION: { fr: 'Appréciation', ar: 'شهادة تقدير' },
    TEST: { fr: 'Test', ar: 'شهادة إنجاز' },
};
export const MENTIONS: Record<string, { fr: string; ar: string }> = {
    PASSABLE: { fr: 'Passable', ar: 'مقبول' },
    ASSEZ_BIEN: { fr: 'Assez bien', ar: 'مستحسن' },
    BIEN: { fr: 'Bien', ar: 'حسن' },
    TRES_BIEN: { fr: 'Très bien', ar: 'حسن جداً' },
    EXCELLENT: { fr: 'Excellent', ar: 'ممتاز' },
};

export const certificatesService = {
    list: async (): Promise<Certificate[]> => (await api.get('/certificates')).data.data || [],
    issue: async (body: unknown): Promise<Certificate[]> => (await api.post('/certificates', body)).data.data,
    texts: async (): Promise<AllTexts> => (await api.get('/certificates/texts')).data.data,
    saveTexts: async (texts: AllTexts): Promise<AllTexts> => (await api.put('/certificates/texts', texts)).data.data,
    revoke: async (id: string): Promise<Certificate> => (await api.post(`/certificates/${id}/revoke`)).data.data,
};

export const verifyUrl = (token: string) => `${window.location.origin}/attestation?t=${encodeURIComponent(token)}`;
export const arabicDate = (d?: string | null) => (d ? d.split('-').reverse().join('/') : '');
// 3 to 10 hours take the plural (ساعات), everything else the singular
export const arabicHours = (h: number) => (h === 1 ? 'ساعة واحدة' : h === 2 ? 'ساعتان' : `${h} ${h % 100 >= 3 && h % 100 <= 10 ? 'ساعات' : 'ساعة'}`);
export const hoursText = (h: number, language: Language = 'AR') => (language === 'AR' ? arabicHours(h) : `${h} ${language === 'FR' ? 'heure' : 'hour'}${h > 1 ? 's' : ''}`);

// ---------- drawing ----------

// Names of the texts that depend on the type
export const KEYS: Record<CertificateType, { title: TextKey; medal: TextKey; F: TextKey; M: TextKey }> = {
    SUCCESS: { title: 'titleSuccess', medal: 'medalSuccess', F: 'successF', M: 'successM' },
    PARTICIPATION: { title: 'titleParticipation', medal: 'medalParticipation', F: 'participationF', M: 'participationM' },
    APPRECIATION: { title: 'titleAppreciation', medal: 'medalAppreciation', F: 'appreciationF', M: 'appreciationM' },
    TEST: { title: 'schoolTitle', medal: 'schoolTitle', F: 'schoolSentence', M: 'schoolSentence' },
};
const titleOf = (c: CertificateContent) => withDefaults(c.texts, c.language || 'AR')[KEYS[c.type].title];
const medalWord = (c: CertificateContent) => withDefaults(c.texts, c.language || 'AR')[KEYS[c.type].medal];
const comma = (c: CertificateContent) => ((c.language || 'AR') === 'AR' ? '، ' : ', ');
const bdi = (s: unknown) => `<bdi>${esc(s)}</bdi>`;
// Puts the values (already HTML) in place of {cin}, {date}…
const fill = (text: string, values: Record<string, string> = {}) => esc(text).replace(/\{(\w+)\}/g, (all, k) => values[k] ?? all);
const visible = (html: string) => html.replace(/<[^>]*>/g, '').replace(/&#?\w+;/g, '.').replace(/[\u064B-\u0652]/g, '');
// One printed line, never two: the page has no room to spare
const line = (html: string, chars: number, cls = '', size = 22) => (html ? `<p class="${cls}" style="white-space:nowrap;font-size:${fit(visible(html), size, chars)}px">${html}</p>` : '');

// The text in its own font and size, when they were changed
const styled = (t: CertificateTexts, key: Styled, html: string) => {
    const { font, size } = readStyle(t[`${key}Style`]);
    return html && (font || size !== 100) ? `<span class="fx${font && TALL.includes(font) ? ' tall' : ''}" style="${font ? `font-family:${familyOf(font)};` : ''}font-size:${size / 100}em">${html}</span>` : html;
};

// Sentences agree with the trainee (لإتمامها / لإتمامه)
const sentences = (c: CertificateContent) => {
    const t = withDefaults(c.texts, c.language || 'AR');
    const her = c.gender === 'F';
    const dates = { debut: bdi(arabicDate(c.startDate)), fin: bdi(arabicDate(c.endDate)) };
    const period = c.startDate && c.endDate ? 'period' : c.endDate ? 'periodEnd' : c.startDate ? 'periodStart' : null;
    const cin = her ? 'cinF' : 'cinM', reason = KEYS[c.type][c.gender || 'M'];
    const mention = c.type === 'SUCCESS' && c.mention && c.mention in MENTIONS ? t[c.mention as keyof CertificateTexts] : '';
    return {
        cin: c.cin ? styled(t, cin, fill(t[cin], { cin: bdi(c.cin) })) : '',
        reason: styled(t, reason as Styled, fill(t[reason])),
        mention: mention ? styled(t, 'mention', fill(t.mention, { mention: `<b>${esc(mention)}</b>` })) : '',
        details: [c.hours ? styled(t, 'hours', fill(t.hours, { heures: hoursText(c.hours, c.language || 'AR') })) : '', period ? styled(t, period, fill(t[period], dates)) : ''].filter(Boolean).join(comma(c)),
    };
};

const pageHtml = (c: CertificateContent, logo: string, qr: string) => {
    const s = sentences(c);
    const t = withDefaults(c.texts, c.language || 'AR');
    const title = titleOf(c);
    const issued = bdi(arabicDate(c.issuedOn));
    const small = (key: 'scan' | 'issuedOn', chars: number, values = {}, text = t[key]) => (text ? `<small style="white-space:nowrap;font-size:${fit(visible(fill(text, values)), 15, chars)}px">${styled(t, key, fill(text, values))}</small>` : '');
    const under = (key: 'signature' | 'dateLabel', text = t[key]) => `<span class="under" style="white-space:nowrap;font-size:${fit(text, 19, 28)}px">${styled(t, key, esc(text))}</span>`;
    const code = `<div class="qr">${qr}${small('scan', 26)}<small>${bdi(c.number)}</small></div>`;
    const mark = c.image ? `<div class="marks"><img class="logo" src="${esc(logo)}" alt=""><img class="logo" src="${esc(c.image)}" alt=""></div>` : `<img class="logo" src="${esc(logo)}" alt="">`;
    const heading = (size: number, chars: number) => `<h1 style="font-size:${fit(title, size, chars)}px">${styled(t, KEYS[c.type].title as Styled, esc(title))}</h1>`;
    const name = (chars: number) => `<h2 style="font-size:${fit(c.studentName, 56, chars)}px">${styled(t, 'name', esc(c.studentName))}</h2>${line(s.cin, 85, 'cin', 18)}`;
    // Date on its own line, code in the middle; or, when a medal is in the middle, date under the signature
    const at = (cls: string, key: Styled, text: string, size: number, chars: number, values = {}) => (text ? `<p class="${cls}" style="font-size:${fit(visible(fill(text, values)), size, chars)}px">${styled(t, key, fill(text, values))}</p>` : '');
    const training = styled(t, 'training', esc(c.trainingName));
    const footer = c.design === 'SCHOOL' ? `<div class="middle">${code}</div>` : c.design === 'WAVES' || c.design === 'ELEGANT' || c.design === 'BURGUNDY'
        ? `<div class="sign right"><em></em>${under('signature')}</div><div class="middle">${code}</div><div class="sign left"><em>${issued}</em>${under('dateLabel')}</div>`
        : `<div class="sign right"><em></em>${under('signature')}${small('issuedOn', 34, { date: issued })}</div><div class="sign left">${code}</div>`;
    const banner = `<div class="dots"></div><div class="band" style="font-size:${fit(c.trainingName, 30, 46)}px">${training}</div><div class="dots"></div>
${line([s.mention, s.details].filter(Boolean).join(comma(c)), 95)}`;
    const plain = `${name(22)}${line(s.reason, 72)}<h3 style="font-size:${fit(c.trainingName, 36, 34)}px">${training}</h3>${line(s.details, 72)}${line(s.mention, 72)}`;
    const intro = line(styled(t, 'introGeometric', fill(t.introGeometric)), 72);
    const body: Record<CertificateDesign, () => string> = {
        WAVES: () => `<div class="in">${mark}<div class="title"${widthOf(title) > 16 ? ' style="width:690px"' : ''}><i></i><i></i>${heading(58, widthOf(title) > 16 ? 19 : 14)}</div>${line(styled(t, 'introWaves', fill(t.introWaves)), 70)}${name(24)}${line(s.reason, 70)}${banner}</div>`,
        GEOMETRIC: () => `<div class="in">${mark}${heading(74, 20)}${intro}${plain}</div>`,
        ELEGANT: () => `<div class="in">${mark}${heading(66, 21)}${intro}${plain}</div>`,
        CRIMSON: () => `<div class="top"><span class="plate">${mark}</span>${heading(66, 23)}</div><div class="in">${intro}${plain}</div>`,
        ROYAL: () => `<div class="top">${heading(66, 19)}</div>${intro ? `<div class="pill">${line(styled(t, 'introGeometric', fill(t.introGeometric)), 54)}</div>` : ''}<div class="in">${mark}${plain}</div>`,
        BURGUNDY: () => `<div class="top"><span class="plate">${mark}</span></div><div class="side">${heading(54, 15)}</div><div class="in">${intro}${name(24)}${line(s.reason, 95)}${banner}</div>`,
        // Every text sits where it is on the paper of the school
        SCHOOL: () => [
            at('s-title', 'schoolTitle', title, 74, 35), at('s-intro', 'schoolIntro', t.schoolIntro, 38, 26), at('s-name', 'name', c.studentName, 50, 28), at('s-text', 'schoolSentence', t.schoolSentence, 35, 82), at('s-in', 'training', c.trainingName, 36, 26),
            at('s-sign', 'schoolSignature', t.schoolSignature, 28, 20), at('s-place', 'schoolPlace', t.schoolPlace, 28, 46, { ville: '......................' }), at('s-date', 'schoolDate', t.schoolDate, 28, 24, { date: issued }),
        ].join(''),
    };
    const medal = readStyle(t[`${KEYS[c.type].medal as Styled}Style`]);
    const art = ART[c.design](medalWord(c), c.image).replace(/ font-size="(\d+)"(?= data-room)/, (all, n) => (medal.font || medal.size !== 100 ? ` style="${medal.font ? `font-family:${familyOf(medal.font)};` : ''}font-size:${(n * medal.size) / 100}px"` : all));
    return `<section class="sheet"><div class="page ${c.design.toLowerCase()}" dir="${dirOf(c.language || 'AR')}">${art}${body[c.design]()}${footer}</div></section>`;
};

// Drawn at 1400 × 990 and scaled to A4 landscape (297 × 210 mm). With zoom, not a
// transform: the browser splits pages on the unscaled size of a transformed block and
// drops the signature and number from every page but the last.
const CSS = (origin: string) => `
${FONT_FACES(origin)}
@page{size:A4 landscape;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Cairo,Tahoma,sans-serif;color:#3a4650;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.sheet{position:relative;width:297mm;height:209.8mm;overflow:hidden;break-after:page;break-inside:avoid}.sheet:last-child{break-after:auto}
.page{position:absolute;left:0;top:0;width:1400px;height:988px;overflow:hidden;background:#fff;zoom:.8018;font-size:22px;line-height:1.65}
.art{position:absolute;inset:0;width:100%;height:100%;font-family:Cairo,Tahoma,sans-serif}.in{position:absolute;text-align:center}
.logo{display:block;margin:0 auto;max-width:260px;object-fit:contain;mix-blend-mode:multiply}
h2{white-space:nowrap}.cin{font-size:18px}p:empty{display:none}
.sign{position:absolute;text-align:center;font-size:19px;font-weight:700}.sign em{display:flex;align-items:flex-end;justify-content:center;height:92px;font-style:normal;font-weight:400;margin-bottom:4px}
.qr svg{display:block;width:96px;height:96px;margin:0 auto 4px}small{display:block;font-size:15px;font-weight:400;line-height:1.5}
.waves .in{top:36px;left:200px;right:200px}.waves .logo{height:126px}
.waves .title{position:relative;width:500px;margin:10px auto 6px}.waves .title i{position:absolute;top:8px;width:66px;height:62px;border:4px solid #0d6b69;border-bottom:0}
.waves .title i:first-child{right:0;border-left:0;border-radius:0 12px 0 0}.waves .title i:nth-child(2){left:0;border-right:0;border-radius:12px 0 0 0}
.waves h1{font-size:58px;font-weight:800;line-height:1.5;color:#0d6b69}.waves h2{line-height:1.5;color:#0d6b69}
.waves .dots{width:760px;margin:6px auto;border-top:4px dotted #0d6b69}
.waves .band{width:800px;margin:0 auto;background:linear-gradient(90deg,#07504f,#1c8c87,#07504f);color:#fff;font-weight:700;height:58px;line-height:58px;white-space:nowrap;clip-path:polygon(0 0,100% 0,97.5% 50%,100% 100%,0 100%,2.5% 50%)}
.waves .sign{width:270px;top:690px}.waves .sign em{border-bottom:2px solid #8fa3a3}.waves .right{right:200px}.waves .left{left:200px}
.waves .middle{position:absolute;left:600px;width:200px;top:686px;text-align:center;color:#0d6b69}
.geometric .in{top:46px;left:320px;right:320px}.geometric .logo{height:122px}
.geometric h1{font-size:74px;font-weight:800;line-height:1.4;color:#1f5361}.geometric h2{line-height:1.45;padding-bottom:12px;color:#a06c0c;border-bottom:3px solid #12305c;margin:0 20px 8px}
.geometric h3{line-height:1.5;color:#12305c}
.geometric .sign{width:250px;top:742px}.geometric .right{right:330px}.geometric .left{left:330px}.geometric .right em{height:78px;border-bottom:3px solid #12305c}
.marks{display:flex;justify-content:center;align-items:center;gap:26px}.marks .logo{margin:0;max-width:220px}
.marks-bg{position:absolute;inset:0;opacity:.07;overflow:hidden}.marks-bg img{position:absolute;width:200px;height:200px;object-fit:contain;transform:rotate(-9deg);mix-blend-mode:multiply}
.badge{position:absolute;left:699px;top:60px;width:204px;height:204px;object-fit:contain}
.school p{position:absolute;left:100px;right:100px;text-align:center;white-space:nowrap;line-height:60px;color:#000;font-family:Helvetica,Arial,sans-serif}.school[dir=rtl] p{font-family:Cairo,Tahoma,sans-serif}
.school .s-title{left:50px;right:50px;top:292px;font-family:Cinzel,Cairo,serif;font-weight:700;color:#0a2a6c}.school .s-intro{left:415px;right:415px;top:367px;font-weight:700;letter-spacing:.13em;color:#1b93a4}.school[dir=rtl] .s-intro{letter-spacing:0}.school[dir=rtl] .s-title{top:284px}.school[dir=rtl] .s-intro{top:371px}
.school .s-name{top:476px;font-family:Cairo,sans-serif;font-weight:800;color:#0a2a6c}.school .s-text{top:562px}.school .s-in{top:660px;font-family:Cairo,sans-serif;font-weight:700;color:#1b93a4}
.school .s-sign{left:120px;right:auto;width:340px;top:842px}.school .s-place,.school .s-date{left:983px;right:auto;width:340px;text-align:start}.school .s-place{top:auto;bottom:134px;line-height:34px;white-space:normal;overflow-wrap:anywhere}.school .s-date{top:847px}
.school .middle{position:absolute;left:600px;width:200px;top:776px;text-align:center;color:#0a2a6c}
.top,.side{position:absolute;text-align:center;left:300px;right:300px}.plate{display:inline-block;background:#fff;border-radius:14px;padding:8px 22px}.plate .logo{height:92px}
.elegant .in{top:88px;left:320px;right:320px}.elegant .logo{height:112px}.elegant h1{font-weight:800;line-height:1.45;color:#23233f}
.elegant h2{line-height:1.5;color:#a4602f}.elegant h3{line-height:1.5;color:#23233f}
.elegant .sign{width:270px;top:690px}.elegant .sign em{border-bottom:2px solid #a4602f}.elegant .right{right:260px}.elegant .left{left:260px}
.elegant .middle,.burgundy .middle{position:absolute;left:600px;width:200px;top:716px;text-align:center}.burgundy .middle{top:738px}
.crimson .top{top:50px}.crimson h1{font-weight:800;line-height:1.5;color:#fff}.crimson .in{top:392px;left:320px;right:320px}
.crimson h2{line-height:1.45;color:#8c0a22}.crimson h3{line-height:1.45;color:#3a4650}
.crimson .sign{width:250px;top:734px}.crimson .right{right:300px}.crimson .left{left:300px}.crimson .right em{height:78px;border-bottom:2px solid #8c0a22}
.royal .top{top:44px;left:380px;right:380px}.royal h1{font-weight:800;line-height:1.6;color:#fff}
.royal .pill{position:absolute;left:350px;right:350px;top:182px;height:56px;line-height:56px;text-align:center;border-radius:28px;background:linear-gradient(90deg,#f39a1d,#ffbe45,#f39a1d);color:#2c0f70;font-weight:700}.royal .pill p{line-height:56px}
.royal .in{top:254px;left:320px;right:320px}.royal .logo{height:108px}.royal h2{line-height:1.5;color:#2c0f70;border-bottom:3px solid #f39a1d;margin:0 60px 8px}.royal h3{line-height:1.5;color:#b85a00}
.royal .sign{width:240px;top:690px}.royal .right{right:310px}.royal .left{left:310px}.royal .right em{height:78px;border-bottom:3px solid #2c0f70}
.burgundy .top{top:16px}.burgundy .side{left:900px;right:50px;top:232px}.burgundy[dir=ltr] .side{left:50px;right:900px}.burgundy h1{font-weight:800;line-height:1.5;color:#5c0f1c}
.burgundy .in{top:396px;left:200px;right:200px}.burgundy h2{line-height:1.5;color:#5c0f1c}.burgundy .dots{width:800px;margin:6px auto;border-top:4px dotted #5c0f1c}
.burgundy .band{width:860px;margin:0 auto;background:linear-gradient(90deg,#6d1524,#3c0810,#6d1524);color:#fff;font-weight:700;height:58px;line-height:58px;white-space:nowrap;clip-path:polygon(0 0,100% 0,97.5% 50%,100% 100%,0 100%,2.5% 50%)}
.burgundy .sign{width:270px;top:716px}.burgundy .sign em{border-bottom:2px solid #5c0f1c}.burgundy .right{right:140px}.burgundy .left{left:140px}
`;

export async function buildCertificatesHtml(list: CertificateContent[], logo?: string | null): Promise<string> {
    const src = absoluteAssetUrl(logo || DEFAULT_LOGO_PATH) || DEFAULT_LOGO_PATH;
    const pages = await Promise.all(list.map(async c => {
        const qr = await QRCode.toString(c.token ? verifyUrl(c.token) : window.location.origin, {
            type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: DESIGNS[c.design].qr, light: '#ffffff' },
        });
        return pageHtml(c, src, qr);
    }));
    return `<!DOCTYPE html><html lang="${list.length ? (list[0].language || 'AR').toLowerCase() : 'ar'}"><head><meta charset="utf-8"><title>${list.length === 1 ? esc(`${titleOf(list[0])} - ${list[0].studentName}`) : `Attestations (${list.length})`}</title><style>${CSS(window.location.origin)}</style></head><body>${pages.join('')}</body></html>`;
}

export async function printCertificates(list: CertificateContent[], logo?: string | null) {
    // Opened before the drawing is ready, otherwise the browser blocks the window
    const win = window.open('', '_blank', 'width=1200,height=850');
    if (!win) { alert('Autorisez les fenêtres pop-up pour imprimer.'); return; }
    win.document.write('<p style="font-family:sans-serif;padding:20px">Préparation des attestations…</p>');
    const html = await buildCertificatesHtml(list, logo);
    win.document.open(); win.document.write(html); win.document.close(); win.focus();
    const ready = Promise.all([win.document.fonts?.ready, ...Array.from(win.document.images).map(i => (i.complete ? null : new Promise(r => { i.onload = i.onerror = r; })))]);
    // Never wait more than 4 s for a slow logo
    await Promise.race([ready, new Promise(r => setTimeout(r, 4000))]);
    fitStyledTexts(win.document);
    setTimeout(() => win.print(), 300);
}
