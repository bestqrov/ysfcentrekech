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
