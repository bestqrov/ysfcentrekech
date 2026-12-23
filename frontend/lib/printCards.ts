import QRCode from 'qrcode';
import { absoluteAssetUrl, DEFAULT_LOGO_PATH } from './branding';

export interface CardData {
    id: string;
    name: string;
    surname: string;
    photo?: string | null;
    birthDate?: string | null;
    schoolLevel?: string | null;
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
    ${!c.isTrainee && subjects ? `<tr><th>Matières</th><td>${esc(subjects)}</td></tr>` : ''}
    ${!c.isTrainee && c.currentSchool?.trim() ? `<tr><th>École</th><td>${esc(c.currentSchool.trim())}</td></tr>` : ''}
    <tr><th>Né(e) le</th><td>${esc(born)}</td></tr>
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

// Premium navy & gold design, deliberately unlike the student cards (white with
// coloured waves): double gold frame, corner ornaments, gold-ringed photo,
// gold-foil "PROFESSEUR", serif name. QR on a white tile so it always scans.
const GOLD_DEFS = `<defs>
  <linearGradient id="tg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#a77a12"/><stop offset="0.25" stop-color="#f3d77a"/><stop offset="0.5" stop-color="#c49a2c"/>
    <stop offset="0.75" stop-color="#f8e7a1"/><stop offset="1" stop-color="#9c7010"/>
  </linearGradient></defs>`;
const corner = (x: number, y: number, sx: number, sy: number) =>
    `<path d="M${x} ${y + 5 * sy} L${x} ${y} L${x + 5 * sx} ${y}" fill="none" stroke="url(#tg)" stroke-width="0.45"/>
     <rect x="${x + 1.2 * sx - 0.55}" y="${y + 1.2 * sy - 0.55}" width="1.1" height="1.1" transform="rotate(45 ${x + 1.2 * sx} ${y + 1.2 * sy})" fill="url(#tg)"/>`;
const goldFrame = () => `
  <svg class="t-frame" viewBox="0 0 54 86" preserveAspectRatio="none">${GOLD_DEFS}
    <rect x="1.6" y="1.6" width="50.8" height="82.8" rx="2.2" fill="none" stroke="url(#tg)" stroke-width="0.7"/>
    <rect x="2.9" y="2.9" width="48.2" height="80.2" rx="1.4" fill="none" stroke="url(#tg)" stroke-width="0.18" opacity="0.9"/>
    ${corner(4.2, 4.2, 1, 1)}${corner(49.8, 4.2, -1, 1)}${corner(4.2, 81.8, 1, -1)}${corner(49.8, 81.8, -1, -1)}
  </svg>`;
const divider = (top: string) => `<div class="t-div" style="top:${top}"><i></i><b></b><i></i></div>`;

const teacherFront = (t: TeacherCardData, school: TeacherCardSchool, logo: string, qr: string) => {
    const since = t.since ? new Date(t.since).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' }) : '—';
    const initials = t.name.split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase();
    return `
<div class="card tcard">
  ${goldFrame()}
  <div class="t-head"><img src="${esc(logo)}" alt=""/><span>${esc(school.schoolName || 'YOUMED Académie Privée')}</span></div>
  <div class="t-photo"><div>${t.photo ? `<img src="${esc(t.photo)}" alt=""/>` : `<b>${esc(initials)}</b>`}</div></div>
  <div class="t-name">${esc(t.name)}</div>
  <div class="t-role"><i></i><span>PROFESSEUR</span><i></i></div>
  <div class="t-subj">${esc(t.subjects.join(' · ') || '')}</div>
  <div class="t-meta">
    <div><small>N° carte</small><span>${esc(t.cardCode)}</span></div>
    <div><small>Depuis</small><span>${esc(since)}</span></div>
    ${t.phone ? `<div class="full"><small>Tél.</small><span>${esc(t.phone)}</span></div>` : ''}
  </div>
  <div class="t-qr">${qr}</div>
  ${divider('75mm')}
  <div class="t-year">ANNÉE SCOLAIRE ${esc(t.year)}</div>
</div>`;
};

const teacherBack = (t: TeacherCardData, school: TeacherCardSchool, logo: string, qr: string) => {
    const address = [school.address, school.city].filter(Boolean).join(', ');
    return `
<div class="card tcard back">
  ${goldFrame()}
  <div class="t-bhead"><img src="${esc(logo)}" alt=""/><span>${esc(school.schoolName || 'YOUMED Académie Privée')}</span></div>
  ${divider('19.6mm')}
  <div class="t-terms">
    <p class="t-h">Conditions d'utilisation</p>
    <ul>
      <li>Carte personnelle et non transmissible.</li>
      <li>À présenter à chaque arrivée : elle enregistre la présence aux séances.</li>
      <li>En cas de perte, prévenir l'administration.</li>
    </ul>
  </div>
  <div class="t-sign"><span>${esc(school.director || '')}</span><i></i><small>Le Directeur</small></div>
  <div class="t-contact">
    ${address ? `<p>${icon('pin')}<span>${esc(address)}</span></p>` : ''}
    ${school.email ? `<p>${icon('mail')}<span>${esc(school.email)}</span></p>` : ''}
    ${school.phone ? `<p>${icon('phone')}<span>${esc(school.phone)}</span></p>` : ''}
  </div>
  <div class="t-qrb">${qr}</div>
  <div class="t-found">${school.phone ? `Carte trouvée ? Merci d'appeler le <b>${esc(school.phone)}</b>` : "Carte trouvée ? Merci de la rapporter à l'établissement."}</div>
</div>`;
};

const TEACHER_CSS = `
.tcard { color: #e8edf5; background:
  repeating-linear-gradient(135deg, rgb(255 255 255 / 0.025) 0 0.35mm, transparent 0.35mm 1.6mm),
  radial-gradient(circle at 50% 28%, #1d3354 0%, #0f1e35 55%, #0a1426 100%); box-shadow: none; }
.t-frame { position: absolute; inset: 0; width: 54mm; height: 85.6mm; }
.t-gold { background: linear-gradient(135deg, #a77a12, #f3d77a 30%, #c49a2c 55%, #f8e7a1 75%, #9c7010); }
.t-head { position: absolute; top: 4.8mm; left: 6mm; right: 6mm; display: flex; flex-direction: column; align-items: center; gap: 0.9mm; }
.t-head img { width: 5.6mm; height: 5.6mm; object-fit: contain; background: #fff; border-radius: 50%; padding: 0.5mm; box-shadow: 0 0 0 0.3mm #d8b45a; }
.t-head span { font-size: 1.85mm; font-weight: 700; letter-spacing: 0.32mm; text-transform: uppercase; color: #f4f1e8; text-align: center; line-height: 1.15; }
.t-div { position: absolute; left: 14mm; right: 14mm; display: flex; align-items: center; gap: 0.8mm; }
.t-div i { flex: 1; height: 0.18mm; background: linear-gradient(90deg, transparent, #d9b65c); }
.t-div i:last-child { background: linear-gradient(90deg, #d9b65c, transparent); }
.t-div b { width: 1mm; height: 1mm; transform: rotate(45deg); background: #e7c873; }
.t-photo { position: absolute; top: 15.6mm; left: 50%; transform: translateX(-50%); width: 22.5mm; height: 22.5mm; border-radius: 50%; padding: 0.75mm;
  background: linear-gradient(135deg, #a77a12, #f3d77a 30%, #c49a2c 55%, #f8e7a1 75%, #9c7010); box-shadow: 0 0.6mm 1.6mm rgb(0 0 0 / 0.45); }
.t-photo > div { width: 100%; height: 100%; border-radius: 50%; overflow: hidden; background: #22385a; border: 0.5mm solid #0f1e35; display: flex; align-items: center; justify-content: center; }
.t-photo img { width: 100%; height: 100%; object-fit: cover; }
.t-photo b { font-family: Georgia, 'Times New Roman', serif; font-size: 8.5mm; color: #e7c873; font-weight: 400; }
.t-name { position: absolute; top: 40.6mm; left: 4mm; right: 4mm; text-align: center; font-family: Georgia, 'Times New Roman', serif; font-size: 3.7mm; color: #ffffff; line-height: 1.1; letter-spacing: 0.1mm; }
.t-role { position: absolute; top: 46.2mm; left: 6mm; right: 6mm; display: flex; align-items: center; gap: 1.2mm; }
.t-role i { flex: 1; height: 0.18mm; background: #c9a649; opacity: 0.8; }
.t-role span { font-size: 2.55mm; font-weight: 900; letter-spacing: 0.75mm; padding-left: 0.75mm;
  background: linear-gradient(135deg, #b8862a, #f6dc85 35%, #c99d33 60%, #fbeaa8 80%, #a87914); -webkit-background-clip: text; background-clip: text; color: transparent; }
.t-subj { position: absolute; top: 50.4mm; left: 5mm; right: 5mm; text-align: center; font-family: Georgia, serif; font-style: italic; font-size: 2.05mm; color: #e3c878; line-height: 1.2; }
.t-meta { position: absolute; top: 57.6mm; left: 6.2mm; width: 26mm; display: grid; grid-template-columns: 1fr 1fr; gap: 1mm 1.6mm; }
.t-meta .full { grid-column: span 2; }
.t-meta small { display: block; font-size: 1.45mm; text-transform: uppercase; letter-spacing: 0.15mm; color: #c9a649; font-weight: 700; }
.t-meta span { display: block; font-size: 1.95mm; color: #f1f4f9; font-weight: 600; white-space: nowrap; }
.t-qr { position: absolute; right: 6.2mm; top: 56.4mm; width: 14mm; height: 14mm; padding: 0.9mm; background: #fff; border-radius: 1.2mm; box-shadow: 0 0 0 0.3mm #d8b45a; }
.t-qr svg, .t-qrb svg { width: 100%; height: 100%; display: block; }
.t-year { position: absolute; bottom: 6.2mm; left: 0; right: 0; text-align: center; font-size: 1.6mm; letter-spacing: 0.4mm; color: #c9a649; font-weight: 700; }
.t-bhead { position: absolute; top: 5.4mm; left: 6mm; right: 6mm; display: flex; flex-direction: column; align-items: center; gap: 1mm; }
.t-bhead img { width: 8.5mm; height: 8.5mm; object-fit: contain; background: #fff; border-radius: 50%; padding: 0.6mm; box-shadow: 0 0 0 0.3mm #d8b45a; }
.t-bhead span { font-size: 2mm; font-weight: 700; letter-spacing: 0.3mm; text-transform: uppercase; color: #f4f1e8; text-align: center; }
.t-terms { position: absolute; top: 22.6mm; left: 6.2mm; right: 6.2mm; font-size: 1.8mm; color: #d9e0ea; line-height: 1.38; }
.t-h { margin: 0 0 0.8mm; font-size: 1.85mm; font-weight: 800; letter-spacing: 0.3mm; text-transform: uppercase; color: #e3c878; }
.t-terms ul { margin: 0; padding-left: 2.4mm; }
.t-terms li { margin-bottom: 0.35mm; }
.t-terms li::marker { color: #d9b65c; }
.t-sign { position: absolute; top: 40.6mm; right: 6.2mm; width: 22mm; text-align: center; font-size: 1.75mm; color: #d9e0ea; }
.t-sign span { display: block; font-family: Georgia, serif; font-style: italic; font-size: 2.1mm; color: #fff; min-height: 2.6mm; }
.t-sign i { display: block; height: 0.2mm; background: linear-gradient(90deg, transparent, #d9b65c, transparent); margin: 2.6mm 0 0.5mm; }
.t-sign small { color: #c9a649; letter-spacing: 0.15mm; text-transform: uppercase; font-size: 1.45mm; font-weight: 700; }
.t-contact { position: absolute; top: 51.4mm; left: 6.2mm; right: 6.2mm; font-size: 1.75mm; color: #e8edf5; }
.t-contact p { margin: 0 0 0.9mm; display: flex; align-items: flex-start; gap: 1.2mm; }
.t-contact svg { width: 2.3mm; height: 2.3mm; flex-shrink: 0; color: #e3c878; }
.t-qrb { position: absolute; left: 50%; transform: translateX(-50%); top: 61mm; width: 13mm; height: 13mm; padding: 0.9mm; background: #fff; border-radius: 1.2mm; box-shadow: 0 0 0 0.3mm #d8b45a; }
.t-found { position: absolute; bottom: 5.4mm; left: 5mm; right: 5mm; text-align: center; font-size: 1.5mm; color: #c7cfdb; }
.t-found b { color: #e3c878; }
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
