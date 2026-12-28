// Backgrounds of the certificates, drawn at 1400 × 990 (A4 landscape)

export const DESIGNS = {
    WAVES: { label: 'Vagues', qr: '#0d6b69' },
    GEOMETRIC: { label: 'Géométrique', qr: '#12305c' },
    ELEGANT: { label: 'Élégant', qr: '#23233f' },
    CRIMSON: { label: 'Rouge et or', qr: '#7d0620' },
    ROYAL: { label: 'Violet', qr: '#2c0f70' },
    BURGUNDY: { label: 'Bordeaux', qr: '#5c0f1c' },
    SCHOOL: { label: "Modèle de l'école", qr: '#0a2a6c' }, // the school's own model, used from its own tab
} as const;
export type CertificateDesign = keyof typeof DESIGNS;
export const DESIGN_IDS = (Object.keys(DESIGNS) as CertificateDesign[]).filter(d => d !== 'SCHOOL');

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
// Long names get smaller letters instead of a second line
// (Latin letters are wider than Arabic ones, vowel marks take no room)
export const widthOf = (s: string) => Array.from(s).reduce((n, c) => n + (/[\u064B-\u0652]/.test(c) ? 0 : /[A-ZÀ-Þ]/.test(c) ? 1.4 : /[a-zß-ÿ]/.test(c) ? 1.2 : 1), 0);
export const fit = (s: string, size: number, chars: number) => { const w = widthOf(s); return Math.round(w <= chars ? size : Math.max(size * 0.45, (size * chars) / w)); };


const ring = (points: number, outer: (i: number) => number, start = 0) =>
    `${Array.from({ length: points }, (_, i) => {
        const a = start + (2 * Math.PI * i) / points;
        return `${i ? 'L' : 'M'}${(outer(i) * Math.cos(a)).toFixed(1)} ${(outer(i) * Math.sin(a)).toFixed(1)}`;
    }).join('')}Z`;
const seal = (r: number, depth: number, teeth: number) => ring(teeth * 2, i => (i % 2 ? r - depth : r));
const star = (r: number) => ring(10, i => (i % 2 ? r * 0.42 : r), -Math.PI / 2);

const GOLD = '<linearGradient id="gold" x1="0" x2="1"><stop offset="0" stop-color="#b57a12"/><stop offset=".35" stop-color="#ffd84d"/><stop offset=".65" stop-color="#d99a1c"/><stop offset="1" stop-color="#ffe27a"/></linearGradient>';

const wavesArt = (medal: string) => `<svg class="art" viewBox="0 0 1400 990"><defs>${GOLD}
<linearGradient id="teal" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#043f40"/><stop offset="1" stop-color="#1c8c87"/></linearGradient></defs>
<path d="M0 0H640C450 20 250 90 0 330Z" fill="#1c8c87"/><path d="M0 95C190 88 390 40 640 0C430 60 200 150 0 372Z" fill="url(#teal)"/><path d="M0 178C175 150 420 60 640 0C420 78 190 190 0 262Z" fill="url(#gold)"/>
<path d="M1400 850C1100 925 700 1010 0 935V990H1400Z" fill="#1c8c87"/><path d="M1400 862C1050 960 640 1000 330 990H1400Z" fill="url(#teal)"/><path d="M1400 806C1080 925 640 985 0 930C640 1000 1090 950 1400 834Z" fill="url(#gold)"/>
<g transform="translate(218,183)"><path d="M-75 45L-130 225L-75 193L-44 235L-5 70Z" fill="#0a5a59"/><path d="M5 70L42 235L75 193L130 225L72 45Z" fill="#127a76"/>
<path d="${seal(100, 9, 30)}" fill="url(#gold)"/><circle r="80" fill="url(#teal)" stroke="#ffe27a" stroke-width="3"/>
${[[-34, -42, 8], [0, -52, 11], [34, -42, 8], [-34, 42, 8], [0, 52, 11], [34, 42, 8]].map(([x, y, r]) => `<path d="${star(r)}" transform="translate(${x},${y})" fill="#ffd84d"/>`).join('')}
<text y="12" text-anchor="middle" font-size="${fit(medal, 34, 7)}" data-room="143" font-weight="800" fill="#ffe27a">${esc(medal)}</text></g></svg>`;

const SIDE = `<path d="M0 0H130L330 235L268 312Z" fill="url(#navy)"/><path d="M0 0L268 312L160 442L0 262Z" fill="url(#green)" filter="url(#shadow)"/><path d="M48 312L160 442L0 632V368Z" fill="url(#navy)" filter="url(#shadow)"/>
<g clip-path="url(#corner)">${Array.from({ length: 17 }, (_, i) => `<path d="M-20 ${632 + i * 26}L260 ${300 + i * 26}V${313 + i * 26}L-20 ${645 + i * 26}Z" fill="url(#stripes)"/>`).join('')}</g>`;
const geometricArt = (medal: string) => `<svg class="art" viewBox="0 0 1400 990"><defs>${GOLD}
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
<text y="9" text-anchor="middle" font-size="${fit(medal, 25, 5)}" data-room="75" font-weight="800" fill="#6b430a">${esc(medal)}</text></g></svg>`;

// ---- navy and copper frame
const COPPER = '<linearGradient id="copper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8d4f2a"/><stop offset=".45" stop-color="#e0a878"/><stop offset="1" stop-color="#9a5a32"/></linearGradient>';
const CORNER = '<path d="M0 0H700L640 62H78V500L0 590Z" fill="url(#ink)"/><path d="M0 0H700L684 17H16V572L0 590Z" fill="#fff" opacity=".07"/><path d="M716 20H1376V360" fill="none" stroke="url(#copper)" stroke-width="3"/>';
const dots = (x: number, y: number) => Array.from({ length: 8 }, (_, i) => `<circle cx="${x + (i % 2) * 24}" cy="${y + Math.floor(i / 2) * 24}" r="4" fill="#d9a27a"/>`).join('');
const elegantArt = (medal: string) => `<svg class="art" viewBox="0 0 1400 990"><defs>${COPPER}
<linearGradient id="ink" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#17172e"/><stop offset="1" stop-color="#3c3c5e"/></linearGradient>
<pattern id="hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V14" stroke="#23233f" stroke-opacity=".07" stroke-width="2"/></pattern></defs>
<rect width="1400" height="990" fill="#fff"/><rect width="1400" height="990" fill="url(#hatch)"/>${CORNER}<g transform="rotate(180 700 495)">${CORNER}</g>
<rect x="78" y="62" width="1244" height="866" fill="none" stroke="url(#copper)" stroke-width="5"/><path d="M96 772L236 910H96Z" fill="url(#copper)"/>${dots(150, 330)}${dots(1226, 600)}
<g transform="translate(1200,190)"><path d="M-34 50L-62 176L-32 158L-8 184L10 66Z" fill="url(#copper)"/><path d="M34 50L62 176L32 158L8 184L-10 66Z" fill="#9a5a32"/>
<path d="${seal(84, 8, 22)}" fill="url(#copper)"/><circle r="64" fill="url(#ink)" stroke="#e8b991" stroke-width="3"/>
${[-50, -25, 0, 25, 50].map(a => `<path d="${star(6)}" fill="#e8b991" transform="rotate(${a}) translate(0,-44)"/>`).join('')}
<text y="13" text-anchor="middle" font-size="${fit(medal, 28, 6)}" data-room="101" font-weight="800" fill="#f3cdaa">${esc(medal)}</text></g></svg>`;

// ---- red arch over gold
const crimsonArt = (medal: string) => `<svg class="art" viewBox="0 0 1400 990"><defs>${GOLD}
<linearGradient id="red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a80424"/><stop offset="1" stop-color="#650414"/></linearGradient>
<linearGradient id="sand"><stop offset="0" stop-color="#e6cb7c"/><stop offset=".5" stop-color="#fbefc9"/><stop offset="1" stop-color="#f6c58d"/></linearGradient>
<radialGradient id="coin"><stop offset="0" stop-color="#fff3c4"/><stop offset=".6" stop-color="#e7c25c"/><stop offset="1" stop-color="#b98a22"/></radialGradient>
<linearGradient id="fade" gradientUnits="userSpaceOnUse" x1="0" x2="1400" y1="0" y2="0"><stop offset=".05" stop-color="#8d8577"/><stop offset=".4" stop-color="#8d8577" stop-opacity="0"/><stop offset=".6" stop-color="#8d8577" stop-opacity="0"/><stop offset=".95" stop-color="#8d8577"/></linearGradient>
<filter id="drop" x="-5%" y="-5%" width="110%" height="120%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-opacity=".3"/></filter></defs>
<rect width="1400" height="990" fill="#fff"/><path d="M0 200L430 330Q170 400 0 525ZM1400 200L970 330Q1230 400 1400 525Z" fill="#e7e6e6"/>
<path d="M0 715Q700 1190 1400 715V990H0Z" fill="url(#sand)"/><path d="M0 0H1400V225Q700 520 0 225Z" fill="url(#red)" filter="url(#drop)"/>
${[42, 56, 70].map(i => `<rect x="${i}" y="${i}" width="${1400 - 2 * i}" height="${990 - 2 * i}" fill="none" stroke="url(#fade)" stroke-width="3"/>`).join('')}
<g transform="translate(700,838)"><circle r="82" fill="none" stroke="#8a6a1c" stroke-width="2" stroke-dasharray="2 7"/><circle r="70" fill="url(#coin)" stroke="#b98a22" stroke-width="2"/><circle r="56" fill="none" stroke="#7d5c12" stroke-width="1.5" stroke-dasharray="4 4"/>
<text y="10" text-anchor="middle" font-size="${fit(medal, 28, 6)}" data-room="101" font-weight="800" fill="#650414">${esc(medal)}</text></g></svg>`;

// ---- violet and orange waves
const ROYAL_SIDE = '<path d="M0 0H701V214H470C395 214 330 190 262 138C185 78 90 66 0 190Z" fill="url(#amber)"/><path d="M0 0H701V196H480C405 196 345 172 280 122C200 60 90 44 0 160Z" fill="url(#violet)"/><rect width="34" height="990" fill="url(#violet)"/><path d="M62 150V800M76 142V800" stroke="#f39a1d" stroke-width="4"/><path d="M0 690C110 690 170 770 260 850C350 925 440 948 560 948H701V990H0Z" fill="url(#amber)"/><path d="M0 730C100 725 160 800 250 875C340 945 440 964 560 964H701V990H0Z" fill="url(#violet)"/><path d="M0 850C90 830 170 890 260 990H0Z" fill="#3d1a94"/>';
const royalArt = (medal: string) => `<svg class="art" viewBox="0 0 1400 990"><defs>
<linearGradient id="violet" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="700" y2="0"><stop offset="0" stop-color="#1c0650"/><stop offset="1" stop-color="#3f1899"/></linearGradient>
<linearGradient id="amber" x1="0" x2="1"><stop offset="0" stop-color="#f07f0e"/><stop offset=".5" stop-color="#ffb52e"/><stop offset="1" stop-color="#f08a12"/></linearGradient></defs>
<rect width="1400" height="990" fill="#fff"/><path d="M34 420C300 300 420 560 260 860L34 800ZM1366 420C1100 300 980 560 1140 860L1366 800Z" fill="#ece9f3"/>
${ROYAL_SIDE}<g transform="translate(1400,0) scale(-1,1)">${ROYAL_SIDE}</g><rect x="690" width="20" height="196" fill="#3f1899"/>
<g transform="translate(700,842)"><path d="M-44 60H44V150H-44Z" fill="#3d1a94"/><path d="M-44 60h10V150h-10ZM34 60h10V150H34Z" fill="#f39a1d"/><path d="${seal(96, 8, 14)}" fill="url(#amber)" stroke="#f39a1d" stroke-width="5" stroke-linejoin="round"/><circle r="74" fill="url(#violet)" stroke="#ffd27a" stroke-width="3"/>
${[-1, 0, 1].flatMap(i => [-42, 42].map(y => `<path d="${star(i ? 8 : 10)}" transform="translate(${i * 28},${y})" fill="#ffb52e"/>`)).join('')}
<text y="11" text-anchor="middle" font-size="${fit(medal, 32, 6)}" data-room="115" font-weight="800" fill="#ffd27a">${esc(medal)}</text></g></svg>`;

// ---- burgundy and gold ribbon
const WING = '<path d="M0 0C270 44 500 150 668 318L612 344C450 190 240 66 0 0Z" fill="url(#gold)"/>';
const burgundyArt = (medal: string) => `<svg class="art" viewBox="0 0 1400 990"><defs>${GOLD}
<linearGradient id="wine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6d1524"/><stop offset=".5" stop-color="#3c0810"/><stop offset="1" stop-color="#6d1524"/></linearGradient></defs>
<rect width="1400" height="990" fill="#fff"/><path d="M0 0H1400C1130 44 900 150 732 318H668C500 150 270 44 0 0Z" fill="url(#wine)"/>${WING}<g transform="translate(1400,0) scale(-1,1)">${WING}</g>
<path d="M0 972Q420 962 700 926Q980 962 1400 972V990H0Z" fill="url(#gold)"/><path d="M0 980Q420 972 700 938Q980 972 1400 980V990H0Z" fill="url(#wine)"/>
<g transform="translate(700,290)"><path d="${seal(94, 7, 26)}" fill="url(#gold)"/><circle r="74" fill="url(#wine)" stroke="#ffe27a" stroke-width="3"/>
${[-1, 0, 1].flatMap(i => [-42, 42].map(y => `<path d="${star(i ? 8 : 11)}" transform="translate(${i * 30},${y})" fill="#ffd84d"/>`)).join('')}
<text y="11" text-anchor="middle" font-size="${fit(medal, 32, 6)}" data-room="115" font-weight="800" fill="#ffe27a">${esc(medal)}</text></g></svg>`;

// Centres of the watermark, as on the paper of the school
const BADGES = [[295, 315], [340, 575], [383, 826], [250, 60], [1273, 160], [1317, 405], [820, 492], [864, 744], [1350, 658], [910, 1000]];
const CAPS = [[528, 310], [570, 530], [613, 785], [1035, 200], [1080, 440], [1122, 700], [1165, 950], [80, 365], [118, 610], [165, 850]];

export const ART: Record<CertificateDesign, (medal: string, image?: string | null) => string> = {
    WAVES: wavesArt, GEOMETRIC: geometricArt, ELEGANT: elegantArt, CRIMSON: crimsonArt, ROYAL: royalArt, BURGUNDY: burgundyArt,
    // Made from the PDF of the school, without the words that can be changed
    // With another picture, the English badge gives way to it, in the watermark too.
    SCHOOL: (_medal, image) => {
        const file = (name: string) => `${window.location.origin}/assets/certificates/${name}.webp`;
        if (!image) return `<img class="art" src="${file('english-test')}" alt="">`;
        const marks = (src: string, spots: number[][]) => spots.map(([x, y]) => `<img src="${esc(src)}" style="left:${x - 100}px;top:${y - 100}px" alt="">`).join('');
        return `<img class="art" src="${file('school-blank')}" alt=""><div class="marks-bg">${marks(image, BADGES)}${marks(file('youmed-mark'), CAPS)}</div><img class="badge" src="${esc(image)}" alt="">`;
    },
};

// Small picture for the choice of design. An image and not inline SVG: the ids of the
// gradients would clash between drawings.
export const designThumb = (d: CertificateDesign) => `data:image/svg+xml,${encodeURIComponent(ART[d]('').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))}`;
