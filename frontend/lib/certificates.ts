import QRCode from 'qrcode';
import api from './api';
import { absoluteAssetUrl, DEFAULT_LOGO_PATH } from './branding';
import { CertificateTexts, withDefaults } from './certificateTexts';

export type CertificateType = 'SUCCESS' | 'PARTICIPATION';
export type CertificateDesign = 'WAVES' | 'GEOMETRIC';
export type Gender = 'F' | 'M';

// What is printed on the paper
export interface CertificateContent {
    type: CertificateType;
    design: CertificateDesign;
    studentName: string;
    gender: Gender;
    cin?: string | null;
    trainingName: string;
    hours?: number | null;
    startDate?: string | null; // YYYY-MM-DD
    endDate?: string | null;
    mention?: string | null;
    issuedOn: string;
    number: string;
    token?: string; // absent in the preview, before it is issued
    texts?: Partial<CertificateTexts> | null; // wording changed by the centre
}

export interface Certificate extends CertificateContent {
    id: string;
    token: string;
    studentId: string;
    inscriptionId: string;
    category: string;
    issuedByName?: string | null;
    revokedAt?: string | null;
    createdAt: string;
}

export const TYPE_LABELS: Record<CertificateType, { fr: string; ar: string }> = {
    SUCCESS: { fr: 'Réussite', ar: 'شهادة نجاح' },
    PARTICIPATION: { fr: 'Participation', ar: 'شهادة مشاركة' },
};
export const DESIGN_LABELS: Record<CertificateDesign, string> = { WAVES: 'Vagues', GEOMETRIC: 'Géométrique' };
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
    texts: async (): Promise<Partial<CertificateTexts>> => (await api.get('/certificates/texts')).data.data || {},
    saveTexts: async (texts: Partial<CertificateTexts>): Promise<Partial<CertificateTexts>> => (await api.put('/certificates/texts', texts)).data.data || {},
    revoke: async (id: string): Promise<Certificate> => (await api.post(`/certificates/${id}/revoke`)).data.data,
};

export const verifyUrl = (token: string) => `${window.location.origin}/attestation?t=${encodeURIComponent(token)}`;
export const arabicDate = (d?: string | null) => (d ? d.split('-').reverse().join('/') : '');
// 3 to 10 hours take the plural (ساعات), everything else the singular
export const arabicHours = (h: number) => (h === 1 ? 'ساعة واحدة' : h === 2 ? 'ساعتان' : `${h} ${h % 100 >= 3 && h % 100 <= 10 ? 'ساعات' : 'ساعة'}`);

// ---------- drawing ----------

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const bdi = (s: unknown) => `<bdi>${esc(s)}</bdi>`;
// Long names get smaller letters instead of a second line
const fit = (s: string, size: number, chars: number) => Math.round(s.length <= chars ? size : Math.max(size * 0.5, (size * chars) / s.length));

// Puts the values (already HTML) in place of {cin}, {date}…
const fill = (text: string, values: Record<string, string> = {}) => esc(text).replace(/\{(\w+)\}/g, (all, k) => values[k] ?? all);
const visible = (html: string) => html.replace(/<[^>]*>/g, '').replace(/&#?\w+;/g, '.').replace(/[\u064B-\u0652]/g, '');
// One printed line, never two: the page has no room to spare
const line = (html: string, chars: number, cls = '', size = 22) => (html ? `<p class="${cls}" style="white-space:nowrap;font-size:${fit(visible(html), size, chars)}px">${html}</p>` : '');

const ring = (points: number, outer: (i: number) => number, start = 0) =>
    `${Array.from({ length: points }, (_, i) => {
        const a = start + (2 * Math.PI * i) / points;
        return `${i ? 'L' : 'M'}${(outer(i) * Math.cos(a)).toFixed(1)} ${(outer(i) * Math.sin(a)).toFixed(1)}`;
    }).join('')}Z`;
const seal = (r: number, depth: number, teeth: number) => ring(teeth * 2, i => (i % 2 ? r - depth : r));
const star = (r: number) => ring(10, i => (i % 2 ? r * 0.42 : r), -Math.PI / 2);

const GOLD = '<linearGradient id="gold" x1="0" x2="1"><stop offset="0" stop-color="#b57a12"/><stop offset=".35" stop-color="#ffd84d"/><stop offset=".65" stop-color="#d99a1c"/><stop offset="1" stop-color="#ffe27a"/></linearGradient>';
const titleOf = (c: CertificateContent) => withDefaults(c.texts)[c.type === 'SUCCESS' ? 'titleSuccess' : 'titleParticipation'];
const medalWord = (c: CertificateContent) => withDefaults(c.texts)[c.type === 'SUCCESS' ? 'medalSuccess' : 'medalParticipation'];

const wavesArt = (c: CertificateContent) => `<svg class="art" viewBox="0 0 1400 990"><defs>${GOLD}
<linearGradient id="teal" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#043f40"/><stop offset="1" stop-color="#1c8c87"/></linearGradient></defs>
<path d="M0 0H640C450 20 250 90 0 330Z" fill="#1c8c87"/><path d="M0 95C190 88 390 40 640 0C430 60 200 150 0 372Z" fill="url(#teal)"/><path d="M0 178C175 150 420 60 640 0C420 78 190 190 0 262Z" fill="url(#gold)"/>
<path d="M1400 850C1100 925 700 1010 0 935V990H1400Z" fill="#1c8c87"/><path d="M1400 862C1050 960 640 1000 330 990H1400Z" fill="url(#teal)"/><path d="M1400 806C1080 925 640 985 0 930C640 1000 1090 950 1400 834Z" fill="url(#gold)"/>
<g transform="translate(218,183)"><path d="M-75 45L-130 225L-75 193L-44 235L-5 70Z" fill="#0a5a59"/><path d="M5 70L42 235L75 193L130 225L72 45Z" fill="#127a76"/>
<path d="${seal(100, 9, 30)}" fill="url(#gold)"/><circle r="80" fill="url(#teal)" stroke="#ffe27a" stroke-width="3"/>
${[[-34, -42, 8], [0, -52, 11], [34, -42, 8], [-34, 42, 8], [0, 52, 11], [34, 42, 8]].map(([x, y, r]) => `<path d="${star(r)}" transform="translate(${x},${y})" fill="#ffd84d"/>`).join('')}
<text y="12" text-anchor="middle" font-size="${fit(medalWord(c), 34, 7)}" font-weight="800" fill="#ffe27a">${esc(medalWord(c))}</text></g></svg>`;

const SIDE = `<path d="M0 0H130L330 235L268 312Z" fill="url(#navy)"/><path d="M0 0L268 312L160 442L0 262Z" fill="url(#green)" filter="url(#shadow)"/><path d="M48 312L160 442L0 632V368Z" fill="url(#navy)" filter="url(#shadow)"/>
<g clip-path="url(#corner)">${Array.from({ length: 17 }, (_, i) => `<path d="M-20 ${632 + i * 26}L260 ${300 + i * 26}V${313 + i * 26}L-20 ${645 + i * 26}Z" fill="url(#stripes)"/>`).join('')}</g>`;
const geometricArt = (c: CertificateContent) => `<svg class="art" viewBox="0 0 1400 990"><defs>${GOLD}
<linearGradient id="paper"><stop offset="0" stop-color="#bcd6cf"/><stop offset=".32" stop-color="#fff"/><stop offset=".68" stop-color="#fff"/><stop offset="1" stop-color="#bcd6cf"/></linearGradient>
<linearGradient id="navy" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0c2558"/><stop offset="1" stop-color="#275a68"/></linearGradient>
<linearGradient id="green" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#0c2558"/><stop offset="1" stop-color="#2f7468"/></linearGradient>
<linearGradient id="stripes" gradientUnits="userSpaceOnUse" x1="0" y1="600" x2="150" y2="990"><stop offset="0" stop-color="#12305c"/><stop offset=".55" stop-color="#2f8079"/><stop offset="1" stop-color="#e6d79c"/></linearGradient>
<clipPath id="corner"><path d="M0 640L30 604L215 822L70 990H0Z"/></clipPath>
<filter id="shadow" x="-20%" y="-20%" width="150%" height="150%"><feDropShadow dx="8" dy="10" stdDeviation="14" flood-color="#0c2558" flood-opacity=".28"/></filter></defs>
<rect width="1400" height="990" fill="url(#paper)"/><path d="M118 31H1282V34H118ZM20 957H1380V960H20Z" fill="#c9972b"/>${SIDE}<g transform="translate(1400,0) scale(-1,1)">${SIDE}</g>
<g transform="translate(700,808)"><path d="M-28 45L-72 128L-40 120L-22 146L8 62Z" fill="url(#gold)"/><path d="M28 45L72 128L40 120L22 146L-8 62Z" fill="url(#gold)"/>
<path d="${seal(80, 8, 18)}" fill="#1f5361" stroke="#1f5361" stroke-width="6" stroke-linejoin="round"/><circle r="62" fill="#f7f3df" stroke="#d99a1c" stroke-width="3"/><circle r="43" fill="url(#gold)"/>
${[-60, -30, 0, 30, 60].map(a => `<path d="${star(6)}" fill="#c9972b" transform="rotate(${a}) translate(0,-52)"/>`).join('')}
<text y="9" text-anchor="middle" font-size="${fit(medalWord(c), 25, 5)}" font-weight="800" fill="#6b430a">${esc(medalWord(c))}</text></g></svg>`;

// Sentences agree with the trainee (لإتمامها / لإتمامه)
const sentences = (c: CertificateContent) => {
    const t = withDefaults(c.texts);
    const her = c.gender === 'F';
    const dates = { debut: bdi(arabicDate(c.startDate)), fin: bdi(arabicDate(c.endDate)) };
    const period = c.startDate && c.endDate ? t.period : c.endDate ? t.periodEnd : c.startDate ? t.periodStart : '';
    const mention = c.type === 'SUCCESS' && c.mention && c.mention in MENTIONS ? t[c.mention as keyof CertificateTexts] : '';
    return {
        cin: c.cin ? fill(her ? t.cinF : t.cinM, { cin: bdi(c.cin) }) : '',
        reason: fill(c.type === 'SUCCESS' ? (her ? t.successF : t.successM) : her ? t.participationF : t.participationM),
        mention: mention ? fill(t.mention, { mention: `<b>${esc(mention)}</b>` }) : '',
        details: [c.hours ? fill(t.hours, { heures: arabicHours(c.hours) }) : '', fill(period, dates)].filter(Boolean).join('، '),
    };
};

const pageHtml = (c: CertificateContent, logo: string, qr: string) => {
    const s = sentences(c);
    const t = withDefaults(c.texts);
    const title = titleOf(c);
    const issued = bdi(arabicDate(c.issuedOn));
    const small = (text: string, chars: number, values = {}) => (text ? `<small style="white-space:nowrap;font-size:${fit(visible(fill(text, values)), 15, chars)}px">${fill(text, values)}</small>` : '');
    const under = (text: string) => `<span style="white-space:nowrap;font-size:${fit(text, 19, 28)}px">${esc(text)}</span>`;
    const code = `<div class="qr">${qr}${small(t.scan, 26)}<small>${bdi(c.number)}</small></div>`;
    const body = c.design === 'WAVES'
        ? `${wavesArt(c)}<div class="in">
<img class="logo" src="${esc(logo)}" alt=""><div class="title"${title.length > 16 ? ' style="width:640px"' : ''}><i></i><i></i><h1 style="font-size:${fit(title, 58, 14)}px">${esc(title)}</h1></div>
${line(fill(t.introWaves), 70)}<h2 style="font-size:${fit(c.studentName, 56, 24)}px">${esc(c.studentName)}</h2>${line(s.cin, 85, 'cin', 18)}
${line(s.reason, 70)}<div class="dots"></div><div class="band" style="font-size:${fit(c.trainingName, 30, 46)}px">${esc(c.trainingName)}</div><div class="dots"></div>
${line([s.mention, s.details].filter(Boolean).join('، '), 95)}</div>
<div class="sign right"><em></em>${under(t.signature)}</div><div class="middle">${code}</div><div class="sign left"><em>${issued}</em>${under(t.dateLabel)}</div>`
        : `${geometricArt(c)}<div class="in">
<img class="logo" src="${esc(logo)}" alt=""><h1 style="font-size:${fit(title, 74, 17)}px">${esc(title)}</h1>${line(fill(t.introGeometric), 72)}
<h2 style="font-size:${fit(c.studentName, 56, 22)}px">${esc(c.studentName)}</h2>${line(s.cin, 85, 'cin', 18)}
${line(s.reason, 72)}<h3 style="font-size:${fit(c.trainingName, 36, 34)}px">${esc(c.trainingName)}</h3>${line(s.details, 72)}${line(s.mention, 72)}</div>
<div class="sign right"><em></em>${under(t.signature)}${small(t.issuedOn, 34, { date: issued })}</div><div class="sign left">${code}</div>`;
    return `<section class="sheet"><div class="page ${c.design === 'WAVES' ? 'waves' : 'geo'}" dir="rtl">${body}</div></section>`;
};

// Drawn at 1400 × 990 and scaled to A4 landscape (297 × 210 mm). With zoom, not a
// transform: the browser splits pages on the unscaled size of a transformed block and
// drops the signature and number from every page but the last.
const CSS = (origin: string) => `
@font-face{font-family:Cairo;src:url(${origin}/assets/fonts/cairo-arabic-400-800.woff2);font-weight:400 800;unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFC}
@font-face{font-family:Cairo;src:url(${origin}/assets/fonts/cairo-latin-400-800.woff2);font-weight:400 800;unicode-range:U+0000-00FF,U+2000-206F}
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
.geo .in{top:46px;left:320px;right:320px}.geo .logo{height:122px}
.geo h1{font-size:74px;font-weight:800;line-height:1.4;color:#1f5361}.geo h2{line-height:1.45;padding-bottom:12px;color:#a06c0c;border-bottom:3px solid #12305c;margin:0 20px 8px}
.geo h3{line-height:1.5;color:#12305c}
.geo .sign{width:250px;top:742px}.geo .right{right:330px}.geo .left{left:330px}.geo .right em{height:78px;border-bottom:3px solid #12305c}
`;

export async function buildCertificatesHtml(list: CertificateContent[], logo?: string | null): Promise<string> {
    const src = absoluteAssetUrl(logo || DEFAULT_LOGO_PATH) || DEFAULT_LOGO_PATH;
    const pages = await Promise.all(list.map(async c => {
        const qr = await QRCode.toString(c.token ? verifyUrl(c.token) : window.location.origin, {
            type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: c.design === 'WAVES' ? '#0d6b69' : '#12305c', light: '#ffffff' },
        });
        return pageHtml(c, src, qr);
    }));
    return `<!DOCTYPE html><html lang="ar"><head><meta charset="utf-8"><title>${list.length === 1 ? esc(`${titleOf(list[0])} - ${list[0].studentName}`) : `Attestations (${list.length})`}</title><style>${CSS(window.location.origin)}</style></head><body>${pages.join('')}</body></html>`;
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
    setTimeout(() => win.print(), 300);
}
