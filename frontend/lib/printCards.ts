import QRCode from 'qrcode';
import { absoluteAssetUrl, DEFAULT_LOGO_PATH } from './branding';
import { PLATFORM_NAME } from './platform';

export interface CardData {
    id: string;
    name: string;
    surname: string;
    photo?: string | null;
    birthDate?: string | null;
    schoolLevel?: string | null;
    schoolYear?: string | null;
    currentSchool?: string | null;
    subjects?: string[]; // soutien subjects studied at the academy
    formations: string[];
    isTrainee: boolean;
    cardCode: string;
    year: string;
}

export interface CardSchool {
    schoolName?: string;
    logo?: string | null;
    phone?: string;
    email?: string;
    address?: string;
    city?: string;
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

// Colour of the card by school level (same palette as the profile pages)
const cardColor = (c: CardData) => {
    if (c.isTrainee) return { main: '#f97316', label: 'Formation Professionnelle' };
    const n = String(c.schoolLevel || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
    if (n.startsWith('PRIMAIRE')) return { main: '#10b981', label: 'Primaire' };
    if (n.startsWith('COLLEGE')) return { main: '#3b82f6', label: 'Collège' };
    if (n.startsWith('LYCEE') || n.includes('BAC')) return { main: '#8b5cf6', label: 'Lycée' };
    if (n.startsWith('AUTRE')) return { main: '#0891b2', label: 'Communication' };
    return { main: '#6366f1', label: c.schoolLevel || 'Soutien scolaire' };
};
const NAVY = '#1f2a44';

const topWave = (color: string) => `
<svg class="wave-top" viewBox="0 0 54 30" preserveAspectRatio="none">
  <path d="M0 0H54V14C44 22 33 10 22 15C13 19 6 24 0 21Z" fill="${color}"/>
  <path d="M0 21C6 24 13 19 22 15C33 10 44 22 54 14V17C44 25 33 14 22 18.5C13 22.5 6 27 0 24Z" fill="${NAVY}"/>
</svg>`;

const bottomWave = (color: string) => `
<svg class="wave-bottom" viewBox="0 0 54 14" preserveAspectRatio="none">
  <path d="M0 6C10 1 20 10 32 6C41 3 48 1 54 3V14H0Z" fill="${NAVY}"/>
  <path d="M0 9C10 4 20 13 32 9C41 6 48 4 54 6V14H0Z" fill="${color}"/>
</svg>`;

const qrSvg = (code: string) => QRCode.toString(code, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: NAVY, light: '#ffffff00' } });

const front = (c: CardData, school: CardSchool, logo: string, qr: string) => {
    const { main, label } = cardColor(c);
    const role = c.isTrainee ? 'STAGIAIRE' : 'ÉLÈVE';
    const detail = c.isTrainee ? (c.formations.join(', ') || 'Formation') : label;
    const born = c.birthDate ? new Date(c.birthDate).toLocaleDateString('fr-FR') : '—';
    const subjects = (c.subjects || []).filter(Boolean).join(', ');
    const address = [school.address, school.city].filter(Boolean).join(', ');
    const initials = `${c.name?.[0] || ''}${c.surname?.[0] || ''}`.toUpperCase();
    return `
<div class="card" style="--c:${main}">
  ${topWave(main)}
  <div class="brand"><img src="${esc(logo)}" alt=""/><span>${esc(school.schoolName || 'YOUMED Académie Privée')}${address ? `<small>${esc(address)}</small>` : ''}${school.phone ? `<small>${esc(school.phone)}</small>` : ''}</span></div>
  <div class="photo" style="border-color:${main}">${c.photo ? `<img src="${esc(c.photo)}" alt=""/>` : `<b style="color:${main}">${esc(initials)}</b>`}</div>
  <div class="name">${esc(`${c.name} ${c.surname}`.trim())}</div>
  <div class="role" style="color:${main}">${role} · ${esc(c.isTrainee ? 'FORMATION PRO' : label.toUpperCase())}</div>
  <table class="info">
    <tr><th>N° carte</th><td>${esc(c.cardCode)}</td></tr>
    ${c.isTrainee ? `<tr><th>Formation</th><td>${esc(detail)}</td></tr>` : ''}
    ${!c.isTrainee && c.schoolYear ? `<tr><th>Classe</th><td>${esc(c.schoolYear)}</td></tr>` : ''}
    ${!c.isTrainee && subjects ? `<tr><th>Matières</th><td>${esc(subjects)}</td></tr>` : ''}
    ${!c.isTrainee && c.currentSchool?.trim() ? `<tr><th>École</th><td>${esc(c.currentSchool.trim())}</td></tr>` : ''}
    ${c.birthDate ? `<tr><th>Né(e) le</th><td>${esc(born)}</td></tr>` : ''}
    <tr><th>Année</th><td>${esc(c.year)}</td></tr>
  </table>
  <div class="qr">${qr}</div>
  ${bottomWave(main)}
  <div class="found">${school.phone ? `Carte trouvée ? Merci d'appeler l'académie : <b>${esc(school.phone)}</b>` : "Carte trouvée ? Merci de la rapporter à l'académie."}</div>
</div>`;
};

const back = (c: CardData, school: CardSchool, logo: string, qr: string) => {
    const { main } = cardColor(c);
    const address = [school.address, school.city].filter(Boolean).join(', ');
    return `
<div class="card back" style="--c:${main}">
  ${topWave(main)}
  <div class="back-brand"><img src="${esc(logo)}" alt=""/><span>${esc(school.schoolName || 'YOUMED Académie Privée')}</span></div>
  <table class="info contact">
    ${school.phone ? `<tr><th>Téléphone</th><td>${esc(school.phone)}</td></tr>` : ''}
    ${school.email ? `<tr><th>Email</th><td>${esc(school.email)}</td></tr>` : ''}
    ${address ? `<tr><th>Adresse</th><td>${esc(address)}</td></tr>` : ''}
  </table>
  <p class="terms"><b>Conditions d'utilisation :</b> carte personnelle, à présenter à l'entrée de l'établissement. En cas de perte, prévenir l'administration.</p>
  <div class="qr-big">${qr}</div>
  ${bottomWave(main)}
  <div class="powered">Propulsé par <b>${PLATFORM_NAME}</b></div>
</div>`;
};

const CSS = `
@page { size: A4; margin: 8mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font-family: 'Segoe UI', Helvetica, Arial, sans-serif; color: ${NAVY}; background: #fff; }
.sheet { display: grid; grid-template-columns: repeat(3, 54mm); grid-auto-rows: 85.6mm; gap: 6mm 8mm; justify-content: center; page-break-after: always; padding-top: 4mm; }
.sheet:last-child { page-break-after: auto; }
.preview { display: flex; gap: 8mm; justify-content: center; padding: 6mm; background: #eef0f4; }
.card { position: relative; width: 54mm; height: 85.6mm; border-radius: 3mm; overflow: hidden; background: #fff; box-shadow: 0 0 0 0.2mm #d9dde5; }
.wave-top { position: absolute; top: 0; left: 0; width: 54mm; height: 30mm; }
.wave-bottom { position: absolute; bottom: 0; left: 0; width: 54mm; height: 9mm; }
.brand { position: absolute; top: 4.2mm; right: 2.5mm; left: 2.5mm; display: flex; align-items: center; justify-content: center; gap: 1.5mm; color: #fff; font-weight: 800; font-size: 2.4mm; text-align: center; line-height: 1.1; }
.brand span { max-width: 38mm; }
.brand small { display: block; font-size: 1.6mm; font-weight: 600; opacity: 0.95; margin-top: 0.3mm; }
.brand img { width: 8mm; height: 8mm; object-fit: contain; background: #fff; border-radius: 1.6mm; padding: 0.4mm; }
.photo { position: absolute; top: 13mm; left: 50%; transform: translateX(-50%); width: 25mm; height: 25mm; border-radius: 50%; border: 1.3mm solid; background: #f3f4f6; overflow: hidden; display: flex; align-items: center; justify-content: center; }
.photo img { width: 100%; height: 100%; object-fit: cover; }
.photo b { font-size: 9mm; }
.name { position: absolute; top: 40.5mm; left: 2mm; right: 2mm; text-align: center; font-weight: 900; font-size: 3.6mm; text-transform: uppercase; line-height: 1.1; }
.role { position: absolute; top: 45.6mm; left: 2mm; right: 2mm; text-align: center; font-weight: 800; font-size: 2.3mm; letter-spacing: 0.2mm; }
.info { position: absolute; top: 50mm; left: 3.5mm; width: 33mm; border-collapse: collapse; font-size: 2.1mm; }
.info th { text-align: left; font-weight: 700; padding: 0.45mm 1mm 0.45mm 0; white-space: nowrap; border-bottom: 0.2mm solid #e5e7eb; }
.info td { padding: 0.45mm 0 0.45mm 1mm; border-left: 0.3mm solid var(--c, #f0a46c); border-bottom: 0.2mm solid #e5e7eb; word-break: break-word; }
.card:not(.back) .wave-bottom { height: 12.5mm; } /* taller footer on the front so the found-card line sits in the colour band */
.powered { position: absolute; left: 0; right: 0; bottom: 1.1mm; text-align: center; color: #fff; font-size: 1.5mm; font-weight: 600; letter-spacing: 0.1mm; opacity: 0.95; }
.powered b { font-weight: 900; }
.found { position: absolute; left: 2mm; right: 2mm; bottom: 0.9mm; text-align: center; color: #fff; font-size: 1.6mm; font-weight: 600; line-height: 1.15; }
.found b { font-weight: 800; }
.qr { position: absolute; right: 3mm; bottom: 13.5mm; width: 13mm; height: 13mm; }
.qr svg, .qr-big svg { width: 100%; height: 100%; display: block; }
.back-brand { position: absolute; top: 20.5mm; left: 3mm; right: 3mm; display: flex; flex-direction: column; align-items: center; gap: 1.2mm; font-weight: 900; font-size: 3mm; text-align: center; }
.back-brand img { width: 12mm; height: 12mm; object-fit: contain; }
.contact { top: 39.5mm; left: 3.5mm; width: 47mm; }
.terms { position: absolute; top: 53.8mm; left: 3.5mm; right: 3.5mm; margin: 0; font-size: 1.9mm; line-height: 1.35; color: #374151; }
.qr-big { position: absolute; bottom: 10mm; left: 50%; transform: translateX(-50%); width: 30mm; text-align: center; }
.qr-big svg { width: 13mm; height: 13mm; margin: 0 auto; }
`;

const docHtml = (title: string, body: string) =>
    `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>${body}</body></html>`;

// Front + back side by side (preview in the app)
export async function buildCardPreviewHtml(card: CardData, school: CardSchool): Promise<string> {
    const logo = school.logo || DEFAULT_LOGO_PATH;
    const qr = await qrSvg(card.cardCode);
    return docHtml('Carte', `<div class="preview">${front(card, school, logo, qr)}${back(card, school, logo, qr)}</div>`);
}

// A4 sheets of 9 cards: one page of fronts then one page of backs (mirrored for duplex printing)
export async function buildCardsPrintHtml(cards: CardData[], school: CardSchool): Promise<string> {
    const logo = absoluteAssetUrl(school.logo || DEFAULT_LOGO_PATH) || DEFAULT_LOGO_PATH;
    // Photos are links (/api/photos/...): the print window has no base URL
    cards = cards.map(c => ({ ...c, photo: absoluteAssetUrl(c.photo) }));
    const qrs = await Promise.all(cards.map(c => qrSvg(c.cardCode)));
    let body = '';
    for (let i = 0; i < cards.length; i += 9) {
        const chunk = cards.slice(i, i + 9);
        const chunkQr = qrs.slice(i, i + 9);
        body += `<div class="sheet">${chunk.map((c, k) => front(c, school, logo, chunkQr[k])).join('')}</div>`;
        // Backs: each row of 3 reversed so they line up with the fronts when printed recto-verso
        const rows: string[] = [];
        for (let r = 0; r < chunk.length; r += 3) {
            const row = chunk.slice(r, r + 3).map((c, k) => back(c, school, logo, chunkQr[r + k]));
            while (row.length < 3) row.push('<div></div>');
            rows.push(...row.reverse());
        }
        body += `<div class="sheet">${rows.join('')}</div>`;
    }
    return docHtml(`Cartes (${cards.length})`, body);
}

export async function printCards(cards: CardData[], school: CardSchool) {
    const win = window.open('', '_blank', 'width=1000,height=800');
    if (!win) return;
    win.document.write('<p style="font-family:sans-serif;padding:20px">Préparation des cartes…</p>');
    const html = await buildCardsPrintHtml(cards, school);
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    // wait for photos/logo to load before printing
    setTimeout(() => win.print(), 700);
}


// ===================================================================
// Teacher cards (Personnel › Professeurs) — scanned at reception for the
// teacher's check-in. Same size as student cards (CR80, portrait).
// ===================================================================
export interface TeacherCardData {
    id: string;
    name: string;
    photo?: string | null;
    subjects: string[];
    phone?: string | null;
    since?: string | null;
    cardCode: string;
    year: string;
}

export interface TeacherCardSchool extends CardSchool {
    director?: string;
    accent?: string | null; // main colour of the theme (#rrggbb)
}

const ICON = {
    pin: '<path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
};
const icon = (k: keyof typeof ICON) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;

// Teacher card (shapes clipped inside the gold frame): bold diagonal composition (colour block, slanted band, round
// photo overlapping, info table, big PROFESSEUR; back with the school name set
// vertically on a dark band), navy & charcoal with a gold frame — clearly
// different from the student cards. QR on a white tile so it always scans.
const T_NAVY = '#1b3358';
const T_CHAR = '#26313f';
const T_GOLD_TINT = '#e7d4a1';
const GOLD_DEFS = `<defs>
  <linearGradient id="tg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#a77a12"/><stop offset="0.25" stop-color="#f3d77a"/><stop offset="0.5" stop-color="#c49a2c"/>
    <stop offset="0.75" stop-color="#f8e7a1"/><stop offset="1" stop-color="#9c7010"/>
  </linearGradient></defs>`;
// Gold frame (no ornaments): a main gold line and a fine inner line
const goldFrame = () => `
  <svg class="t-frame" viewBox="0 0 54 86" preserveAspectRatio="none">${GOLD_DEFS}
    <rect x="1.3" y="1.3" width="51.4" height="83.4" rx="2.4" fill="none" stroke="url(#tg)" stroke-width="0.75"/>
    <rect x="2.45" y="2.45" width="49.1" height="81.1" rx="1.6" fill="none" stroke="url(#tg)" stroke-width="0.2"/>
  </svg>`;

// Smart-card details: gold contact chip and contactless symbol
const CHIP = `<svg class="t-chip" viewBox="0 0 30 22"><defs><linearGradient id="tchip" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#b98a22"/><stop offset="0.35" stop-color="#f5dc8a"/><stop offset="0.6" stop-color="#cfa53e"/><stop offset="1" stop-color="#a87a12"/></linearGradient></defs>
  <rect x="0.5" y="0.5" width="29" height="21" rx="4" fill="url(#tchip)" stroke="#8a6410" stroke-width="0.6"/>
  <path d="M0.5 7.5H9.5M0.5 14.5H9.5M20.5 7.5H29.5M20.5 14.5H29.5M9.5 0.5V21.5M20.5 0.5V21.5M9.5 11H20.5" stroke="#8a6410" stroke-width="0.7" fill="none"/>
  <rect x="12" y="5" width="6" height="12" rx="1.5" fill="none" stroke="#8a6410" stroke-width="0.7"/></svg>`;
const CONTACTLESS = `<svg class="t-nfc" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
  <path d="M8.5 7.5a6 6 0 0 1 0 9"/><path d="M12 5a9.5 9.5 0 0 1 0 14"/><path d="M15.5 2.5a13 13 0 0 1 0 19"/><path d="M5 10a2.5 2.5 0 0 1 0 4"/></svg>`;

const teacherFront = (t: TeacherCardData, school: TeacherCardSchool, logo: string, qr: string) => {
    const d = t.since ? new Date(t.since) : null;
    const sinceShort = d ? `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}` : '—';
    const initials = t.name.split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase();
    return `
<div class="card tcard">
  <svg class="t-bg" viewBox="0 0 54 86" preserveAspectRatio="none"><defs><clipPath id="tclip"><rect x="1.3" y="1.3" width="51.4" height="83.4" rx="2.4"/></clipPath></defs><g clip-path="url(#tclip)">
    <polygon points="0,8.5 0,12.2 40,74 40,70.3" fill="${T_GOLD_TINT}"/>
    <polygon points="0,0 9.5,0 54,73 54,84 " fill="${T_CHAR}"/>
    <polygon points="9.5,0 54,0 54,73" fill="${T_NAVY}"/>
    <polygon points="33,86 54,57 54,86" fill="${T_CHAR}"/>
  </g></svg>
  ${goldFrame()}
  <div class="t-school"><b>${esc(school.schoolName || 'YOUMED Académie Privée')}</b><span>Année scolaire ${esc(t.year)}</span></div>
  <div class="t-logo"><img src="${esc(logo)}" alt=""/></div>
  <div class="t-photo"><div>${t.photo ? `<img src="${esc(t.photo)}" alt=""/>` : `<b>${esc(initials)}</b>`}</div></div>
  <div class="t-panel">
    <div class="t-row1">
      ${CHIP}
      <div class="t-num"><small>N° carte</small><span>${esc(t.cardCode.replace(/-/g, ' '))}</span></div>
      ${CONTACTLESS}
    </div>
    <div class="t-pname">${esc(t.name)}</div>
    <div class="t-tags">${t.subjects.slice(0, 4).map(x => `<span>${esc(x)}</span>`).join('') || '<span>—</span>'}</div>
    <div class="t-row3"><small>Membre<br/>depuis</small><b>${esc(sinceShort)}</b><span class="t-status"><i></i>ACTIVE</span></div>
  </div>
  <div class="t-role">PROFESSEUR</div>
  <div class="t-qr">${qr}</div>
</div>`;
};

const teacherBack = (t: TeacherCardData, school: TeacherCardSchool, logo: string, qr: string) => {
    const address = [school.address, school.city].filter(Boolean).join(', ');
    const name = school.schoolName || 'YOUMED Académie Privée';
    // Last word of the school name (e.g. « Privée ») on a second line, centred under the rest
    const words = name.trim().split(/\s+/);
    const nameLast = words.length > 2 ? words[words.length - 1] : '';
    const nameTop = nameLast ? words.slice(0, -1).join(' ') : name;
    return `
<div class="card tcard back">
  <svg class="t-bg" viewBox="0 0 54 86" preserveAspectRatio="none"><defs><clipPath id="tclip"><rect x="1.3" y="1.3" width="51.4" height="83.4" rx="2.4"/></clipPath></defs><g clip-path="url(#tclip)">
    <polygon points="41,0 54,0 54,86 50,86 31,15" fill="${T_CHAR}"/>
    <polygon points="0,40 5.5,53 0,86" fill="${T_CHAR}"/>
  </g></svg>
  ${goldFrame()}
  <div class="t-vert"><b>${esc(nameTop)}${nameLast ? `<br/>${esc(nameLast)}` : ''}</b><span>Carte professeur · ${esc(t.year)}</span></div>
  <div class="t-blogo"><img src="${esc(logo)}" alt=""/></div>
  <div class="t-terms">
    <p class="t-h">Conditions d'utilisation</p>
    <ul>
      <li>Personnelle et non transmissible.</li>
      <li>À présenter à chaque arrivée (présence aux séances).</li>
      <li>Propriété de l'établissement.</li>
    </ul>
  </div>
  <div class="t-sign">
    <small>Le Directeur</small>
    <i></i>
    <div class="t-qrs">${qr}</div>
  </div>
  <div class="t-contact">
    ${address ? `<p>${icon('pin')}<span>${esc(address)}</span></p>` : ''}
    ${school.phone ? `<p>${icon('phone')}<span>${esc(school.phone)}</span></p>` : ''}
    ${school.email ? `<p>${icon('mail')}<span>${esc(school.email)}</span></p>` : ''}
  </div>
  <div class="t-found"><b>Carte trouvée ?</b> Merci de contacter l'administration${school.phone ? ` au ${esc(school.phone)}` : ''} ou de la renvoyer par la poste à l'adresse ci-dessus.</div>
  <div class="t-powered"><i></i><b>Arwa<span>Educ</span></b><i></i></div>
</div>`;
};

const TEACHER_CSS = `
.tcard { background: #fff; box-shadow: none; }
.t-bg, .t-frame { position: absolute; inset: 0; width: 54mm; height: 85.6mm; }
.t-school { position: absolute; top: 4.6mm; right: 4mm; left: 17mm; text-align: center; color: #fff; }
.t-school b { display: block; font-size: 3.1mm; font-weight: 900; line-height: 1.08; letter-spacing: 0.05mm; }
.t-school span { display: block; margin-top: 0.7mm; font-size: 1.75mm; color: #ecd9a6; letter-spacing: 0.1mm; }
.t-logo { position: absolute; top: 20.5mm; right: 5mm; width: 9.5mm; height: 9.5mm; border-radius: 50%; background: #fff; padding: 0.7mm; box-shadow: 0 0 0 0.35mm #d8b45a; }
.t-logo img, .t-blogo img { width: 100%; height: 100%; object-fit: contain; }
.t-photo { position: absolute; top: 19mm; left: 6.2mm; width: 28mm; height: 28mm; border-radius: 50%; padding: 0.5mm;
  background: linear-gradient(135deg, #a77a12, #f3d77a 30%, #c49a2c 55%, #f8e7a1 75%, #9c7010); }
.t-photo > div { width: 100%; height: 100%; border-radius: 50%; overflow: hidden; border: 1mm solid #fff; background: #e9eef5; display: flex; align-items: center; justify-content: center; }
.t-photo img { width: 100%; height: 100%; object-fit: cover; }
.t-photo b { font-size: 9.5mm; font-weight: 900; color: ${T_NAVY}; }
.t-panel { position: absolute; top: 49.3mm; left: 4.2mm; width: 45.6mm; height: 18.4mm; border-radius: 1.8mm; padding: 1.5mm 2mm; box-sizing: border-box;
  background: radial-gradient(circle, rgb(27 51 88 / 0.09) 0.18mm, transparent 0.22mm) 0 0 / 1.3mm 1.3mm, linear-gradient(135deg, #ffffff, #f2f5fa);
  box-shadow: 0 0 0 0.25mm #d6dde8, 0 0.5mm 1.4mm rgb(15 30 53 / 0.18); }
.t-row1 { display: flex; align-items: center; gap: 1.8mm; }
.t-chip { width: 7.2mm; height: 5.3mm; flex-shrink: 0; }
.t-num { flex: 1; min-width: 0; }
.t-num small, .t-row3 small { display: block; font-size: 1.3mm; text-transform: uppercase; letter-spacing: 0.15mm; color: #8a96a8; font-weight: 700; line-height: 1.1; }
.t-num span { display: block; font-family: ui-monospace, 'SF Mono', Menlo, Consolas, 'Courier New', monospace; font-size: 2.75mm; font-weight: 700; letter-spacing: 0.32mm; color: ${T_NAVY}; white-space: nowrap; }
.t-nfc { width: 3.6mm; height: 3.6mm; color: #b08a2a; flex-shrink: 0; }
.t-pname { margin-top: 1.1mm; font-size: 2.6mm; font-weight: 800; color: #111827; text-transform: uppercase; letter-spacing: 0.12mm; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.t-tags { margin-top: 0.8mm; display: flex; flex-wrap: wrap; gap: 0.7mm; max-height: 3.2mm; overflow: hidden; }
.t-tags span { font-size: 1.55mm; font-weight: 700; color: ${T_NAVY}; background: #e8eef7; border: 0.18mm solid #c7d3e6; border-radius: 0.9mm; padding: 0.25mm 0.9mm; }
.t-row3 { position: absolute; left: 2mm; right: 2mm; bottom: 1.3mm; display: flex; align-items: center; gap: 1mm; }
.t-row3 b { font-family: ui-monospace, 'SF Mono', Menlo, Consolas, 'Courier New', monospace; font-size: 2.1mm; color: #111827; letter-spacing: 0.15mm; }
.t-status { margin-left: auto; display: flex; align-items: center; gap: 0.6mm; font-size: 1.5mm; font-weight: 800; letter-spacing: 0.2mm; color: #15803d; }
.t-status i { width: 1.3mm; height: 1.3mm; border-radius: 50%; background: #22c55e; box-shadow: 0 0 0 0.35mm rgb(34 197 94 / 0.25); }
.t-role { position: absolute; left: 7mm; bottom: 7.2mm; font-family: Impact, 'Haettenschweiler', 'Arial Narrow Bold', 'Arial Black', sans-serif; font-size: 5.2mm; line-height: 1; letter-spacing: 0.1mm; color: ${T_CHAR}; }
.t-qr { position: absolute; right: 4.2mm; bottom: 4.2mm; width: 11.5mm; height: 11.5mm; padding: 0.8mm; background: #fff; border-radius: 1mm; box-shadow: 0 0 0 0.3mm #d8b45a; }
.t-qr svg { width: 100%; height: 100%; display: block; }
.t-vert { position: absolute; top: 5mm; right: 4.8mm; width: max-content; display: flex; align-items: center; }
.t-vert b, .t-vert span { writing-mode: vertical-rl; white-space: nowrap; }
.t-vert b { text-align: center; line-height: 1.12; }
.t-vert { flex-direction: row; gap: 0.6mm; }
.t-vert b { font-size: 3.6mm; font-weight: 900; color: #fff; letter-spacing: 0.2mm; }
.t-vert span { font-size: 1.7mm; color: #ecd9a6; letter-spacing: 0.15mm; }
.t-blogo { position: absolute; top: 4.8mm; left: 13.6mm; width: 9mm; height: 9mm; border-radius: 50%; background: #fff; padding: 0.6mm; box-shadow: 0 0 0 0.35mm #d8b45a; }
.t-terms { position: absolute; top: 15.6mm; left: 5.6mm; width: 26.5mm; font-size: 1.62mm; color: #1f2937; line-height: 1.33; }
.t-h { margin: 0 0 0.6mm; font-size: 2.1mm; font-weight: 800; color: ${T_NAVY}; }
.t-terms ul { margin: 0; padding-left: 2.3mm; }
.t-terms li { margin-bottom: 0.35mm; }
.t-terms li::marker { color: #b08a2a; }
.t-sign { position: absolute; top: 31.4mm; left: 6mm; width: 24mm; text-align: center; font-size: 1.7mm; color: #334155; }
.t-sign small { display: block; font-size: 1.55mm; font-weight: 800; letter-spacing: 0.2mm; text-transform: uppercase; color: #8a96a8; }
.t-sign span { display: block; font-family: Georgia, serif; font-style: italic; font-size: 2.3mm; color: ${T_NAVY}; min-height: 3mm; margin-top: 0.6mm; }
.t-sign i { display: block; height: 0.2mm; background: linear-gradient(90deg, transparent, #c49a2c, transparent); margin-top: 0.8mm; }
.t-qrs { width: 15.5mm; height: 15.5mm; margin: 1.6mm auto 0; padding: 0.8mm; background: #fff; border-radius: 1mm; box-shadow: 0 0 0 0.3mm #d8b45a; }
.t-qrs svg { width: 100%; height: 100%; display: block; }
.t-contact { position: absolute; top: 55.6mm; left: 6.6mm; width: 30mm; padding-left: 1.6mm; border-left: 0.45mm solid #c49a2c; font-size: 1.7mm; color: #1f2937; }
.t-contact p { margin: 0 0 0.9mm; display: flex; align-items: flex-start; gap: 1.1mm; line-height: 1.25; }
.t-contact svg { width: 2.2mm; height: 2.2mm; flex-shrink: 0; color: #b08a2a; margin-top: 0.2mm; }
.t-found { position: absolute; top: 72.4mm; left: 6.6mm; width: 33mm; font-size: 1.55mm; line-height: 1.35; color: #475569; }
.t-found b { color: ${T_NAVY}; }
.t-powered { position: absolute; left: 6mm; right: 7.5mm; bottom: 4mm; display: flex; align-items: center; gap: 1.4mm; }
.t-powered i { flex: 1; height: 0.3mm; border-radius: 0.2mm; background: linear-gradient(90deg, transparent, #c49a2c 30%, #f3d77a 60%, #b08a2a); }
.t-powered i:last-child { background: linear-gradient(90deg, #b08a2a, #f3d77a 40%, #c49a2c 70%, transparent); }
.t-powered b { font-size: 1.9mm; font-weight: 900; letter-spacing: 0.15mm; color: ${T_NAVY}; white-space: nowrap; }
.t-powered b span { color: #b08a2a; }
`;

const teacherDoc = (title: string, body: string) =>
    `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}${TEACHER_CSS}</style></head><body>${body}</body></html>`;

export async function buildTeacherCardPreviewHtml(card: TeacherCardData, school: TeacherCardSchool): Promise<string> {
    const logo = school.logo || DEFAULT_LOGO_PATH;
    const qr = await qrSvg(card.cardCode);
    return teacherDoc('Carte professeur', `<div class="preview">${teacherFront(card, school, logo, qr)}${teacherBack(card, school, logo, qr)}</div>`);
}

// A4 sheets of 9: fronts, then backs mirrored row by row for duplex printing
export async function buildTeacherCardsPrintHtml(cards: TeacherCardData[], school: TeacherCardSchool): Promise<string> {
    const logo = absoluteAssetUrl(school.logo || DEFAULT_LOGO_PATH) || DEFAULT_LOGO_PATH;
    cards = cards.map(c => ({ ...c, photo: absoluteAssetUrl(c.photo) }));
    const qrs = await Promise.all(cards.map(c => qrSvg(c.cardCode)));
    let body = '';
    for (let i = 0; i < cards.length; i += 9) {
        const chunk = cards.slice(i, i + 9), cq = qrs.slice(i, i + 9);
        body += `<div class="sheet">${chunk.map((c, k) => teacherFront(c, school, logo, cq[k])).join('')}</div>`;
        const rows: string[] = [];
        for (let r = 0; r < chunk.length; r += 3) {
            const row = chunk.slice(r, r + 3).map((c, k) => teacherBack(c, school, logo, cq[r + k]));
            while (row.length < 3) row.push('<div></div>');
            rows.push(...row.reverse());
        }
        body += `<div class="sheet">${rows.join('')}</div>`;
    }
    return teacherDoc(`Cartes professeurs (${cards.length})`, body);
}

export async function printTeacherCards(cards: TeacherCardData[], school: TeacherCardSchool) {
    const win = window.open('', '_blank', 'width=1000,height=800');
    if (!win) return;
    win.document.write('<p style="font-family:sans-serif;padding:20px">Préparation des cartes…</p>');
    const html = await buildTeacherCardsPrintHtml(cards, school);
    win.document.open(); win.document.write(html); win.document.close(); win.focus();
    setTimeout(() => win.print(), 700);
}
