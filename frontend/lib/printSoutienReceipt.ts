import { absoluteAssetUrl } from './branding';

interface SoutienReceiptItem {
    description: string;
    amount: number;
}

export interface SoutienReceiptData {
    receiptNumber: string;
    date: string;
    issuedTo: string;
    paymentMethod: 'Cash' | 'Check' | string;
    checkNumber?: string;
    items: SoutienReceiptItem[];
    totalAmount: number;
    // Receipt heading, e.g. "Reçu de Formation". Defaults to "Reçu de Soutien".
    receiptTitle?: string;
}

// Heading for a receipt type used across the app ('Soutien' | 'Formation' | 'Other'...)
export const receiptTitleFor = (type?: string): string => {
    const t = (type || '').toLowerCase();
    if (t.startsWith('soutien')) return 'Reçu de Soutien';
    if (t.startsWith('formation')) return 'Reçu de Formation';
    if (t.startsWith('mensualit')) return 'Reçu de Mensualité';
    return 'Reçu';
};

export interface SoutienSchoolProfile {
    schoolName?: string;
    address?: string;
    city?: string;
    phone?: string;
    logo?: string | null;
}

const esc = (s: string) =>
    String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

const ICONS = {
    people: '<svg viewBox="0 0 24 24" fill="#1f3f8f"><circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2 20c0-3.3 2.7-5 6-5s6 1.7 6 5zM12 20c0-2 .8-3.5 2.2-4.4.6-.4 1.100-.6 1.800-.6 3.300 0 6 1.700 6 5z"/></svg>',
    calc: '<svg viewBox="0 0 24 24" fill="#1f3f8f"><path d="M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z" opacity=".9"/><path d="M5 7h4M7 5v4M15 7h4M5 17h4M15 16.500h4M15 18.500h4" stroke="#fff" stroke-width="1.400" fill="none"/></svg>',
    flask: '<svg viewBox="0 0 24 24" fill="#1f3f8f"><path d="M9 2h6v2h-1v5.500l5.500 9.500c.6 1.100-.1 2.500-1.400 2.500H5.900c-1.300 0-2-1.400-1.400-2.500L10 9.500V4H9z"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="#1f3f8f" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="#1f3f8f"><path d="M12 6C10 4.500 7 4 3 4v14c4 0 7 .5 9 2 2-1.500 5-2 9-2V4c-4 0-7 .5-9 2z"/></svg>',
    cap: '<svg viewBox="0 0 24 24" fill="#1f3f8f"><path d="M12 3 1 9l11 6 9-4.900V17h2V9zM5 13.200V17c0 1.700 3.100 3 7 3s7-1.300 7-3v-3.800l-7 3.800z"/></svg>',
    target: '<svg viewBox="0 0 24 24" fill="none" stroke="#1f3f8f" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.500" fill="#1f3f8f"/></svg>',
    hands: '<svg viewBox="0 0 24 24" fill="#1f3f8f"><path d="M2 9l4-3 5 2 3-2 4 3 4-1v6l-5 4-3-1-2 2-3-1-3 1-4-4z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="#1f3f8f"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.500A2.500 2.500 0 1 1 12 6.500a2.500 2.500 0 0 1 0 5z"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="#1f3f8f"><path d="M6.600 10.800a15 15 0 0 0 6.600 6.600l2.200-2.200a1 1 0 0 1 1-.25c1.100.4 2.300.6 3.600.6a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.500a1 1 0 0 1 1 1c0 1.300.2 2.500.6 3.600a1 1 0 0 1-.25 1z"/></svg>',
};

const iconFor = (description: string) => {
    const d = description.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    if (d.includes('inscription')) return ICONS.people;
    if (d.includes('math')) return ICONS.calc;
    if (d.includes('physi') || d.includes('chimi') || d.includes('svt') || d.includes('science')) return ICONS.flask;
    if (d.includes('anglais') || d.includes('francais') || d.includes('allemand') || d.includes('espagnol') || d.includes('arabe') || d.includes('langue')) return ICONS.globe;
    return ICONS.book;
};

const FLAGS = [
    { label: 'Français', bg: 'linear-gradient(90deg,#1f3f8f 33%,#fff 33% 66%,#d62828 66%)' },
    { label: 'Anglais', bg: 'radial-gradient(circle,#d62828 0 22%,transparent 23%),linear-gradient(#1f3f8f,#1f3f8f)' },
    { label: 'Allemand', bg: 'linear-gradient(#111 33%,#d62828 33% 66%,#f2c200 66%)' },
    { label: 'Espagnol', bg: 'linear-gradient(#c8102e 25%,#f2c200 25% 75%,#c8102e 75%)' },
];

export function buildSoutienReceiptHtml(receipt: SoutienReceiptData, profile: SoutienSchoolProfile): string {
    const schoolName = esc(profile.schoolName || 'YOUMED Académie Privée');
    const address = esc([profile.address, profile.city].filter(Boolean).join(', '));
    const phone = esc(profile.phone || '');
    const number = esc(String(receipt.receiptNumber).replace(/.*\s/, ''));
    const title = esc(receipt.receiptTitle || 'Reçu de Soutien');
    const date = new Date(receipt.date).toLocaleDateString('fr-FR');
    const method = receipt.paymentMethod === 'Check' ? 'Chèque' : receipt.paymentMethod === 'Cash' ? 'Cash' : esc(String(receipt.paymentMethod));
    const paymentLine = receipt.paymentMethod === 'Check' && receipt.checkNumber ? `${method} n° ${esc(receipt.checkNumber)}` : method;

    const logoImg = profile.logo
        ? `<img class="logo" src="${esc(profile.logo)}" alt="" />`
        : `<div class="logo logo-fallback">${ICONS.cap}</div>`;

    const rows = receipt.items
        .map(
            i => `<tr><td class="ico">${iconFor(i.description)}</td><td class="desc">${esc(i.description)}</td><td class="amt">${Number(i.amount).toFixed(2)}</td></tr>`
        )
        .join('');

    const flags = FLAGS.map(f => `<span class="lang"><i style="background:${f.bg}"></i>${f.label}</span>`).join('');

    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${title} - ${number}</title>
<style>
    @page { size: A5 landscape; margin: 0; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; font-family: 'Segoe UI', Arial, sans-serif; color: #12224f; background: #fff; }
    :root { --navy: #1f3f8f; --dark: #0f2a6b; --gold: #c9a24b; --light: #d9e7f7; }
    .page { width: 210mm; height: 148mm; position: relative; overflow: hidden; padding: 4mm 8mm 0; }
    .top { display: flex; align-items: center; gap: 5mm; padding-bottom: 1.5mm; border-bottom: 0.4mm solid var(--navy); }
    .brand { width: 44mm; text-align: center; }
    .logo { width: 17mm; height: 17mm; object-fit: contain; display: block; margin: 0 auto 1mm; }
    .logo-fallback svg { width: 100%; height: 100%; }
    .brand .n { font-weight: 800; font-size: 4.6mm; color: var(--navy); line-height: 1; }
    .brand .n b { color: var(--gold); }
    .brand .c { font-size: 3.2mm; letter-spacing: .4mm; color: var(--navy); margin-top: .5mm; }
    .mid { flex: 1; text-align: center; }
    .mid .ar { font-size: 6.4mm; font-weight: 800; color: var(--dark); direction: rtl; }
    .mid .fr { font-size: 7.4mm; font-weight: 800; letter-spacing: .6mm; color: var(--dark); margin-top: 1mm; }
    .mid .tag { font-style: italic; font-family: Georgia, serif; font-size: 4.6mm; color: var(--navy); border-bottom: .4mm solid var(--gold); display: inline-block; padding: 0 2mm .5mm; margin-top: 1mm; }
    .langs { display: flex; gap: 3mm; justify-content: center; margin-top: 1.5mm; font-size: 2.6mm; }
    .lang { display: inline-flex; align-items: center; gap: 1mm; }
    .lang i { display: inline-block; width: 5mm; height: 5mm; border-radius: 50%; border: .2mm solid #ccc; }
    .slogan { width: 40mm; text-align: center; font-family: Georgia, serif; font-style: italic; font-size: 4.4mm; color: var(--navy); }
    .slogan .ar { direction: rtl; }
    .strip { margin-top: 1.5mm; background: var(--dark); color: #fff; padding: .8mm 3mm; font-size: 2.8mm; text-align: center; transform: rotate(-1deg); }
    .row { display: flex; align-items: center; justify-content: space-between; margin-top: 2.5mm; gap: 4mm; }
    .school { font-size: 3.4mm; }
    .school b { display: block; font-size: 4.6mm; font-weight: 800; }
    .title { background: var(--dark); color: #fff; border-radius: 3mm; padding: 1.2mm 8mm; text-align: center; }
    .title .fr { font-size: 6.4mm; font-weight: 800; white-space: nowrap; }
    .title .fr.long { font-size: 5mm; }
    .title .ar { font-size: 4.4mm; direction: rtl; }
    .numbox { border: .35mm solid var(--navy); border-radius: 2.5mm; padding: 1mm 5mm; font-size: 3.8mm; line-height: 1.5; }
    .numbox b { color: var(--dark); }
    .body { display: flex; margin-top: 2mm; gap: 5mm; }
    .left { flex: 1.7; }
    .field { display: flex; align-items: baseline; gap: 3mm; margin-bottom: 1.5mm; font-size: 3.8mm; }
    .field label { font-weight: 700; color: var(--dark); white-space: nowrap; }
    .field span { flex: 1; border-bottom: .3mm dashed var(--navy); font-weight: 700; font-size: 4.6mm; padding-left: 2mm; }
    table { width: 100%; border-collapse: separate; border-spacing: 0; border: .35mm solid var(--navy); border-radius: 2.5mm; overflow: hidden; margin-top: 2mm; }
    th { background: var(--navy); color: #fff; font-size: 3.8mm; padding: 1.2mm; }
    td { border-top: .25mm solid #b9c6dd; padding: .8mm 2mm; font-size: 3.8mm; }
    td.ico { width: 10mm; } td.ico svg { width: 5.5mm; height: 5.5mm; display: block; margin: 0 auto; }
    td.amt { text-align: center; width: 45%; border-left: .3mm solid var(--navy); font-weight: 600; }
    tr.total td { background: var(--light); font-weight: 800; font-size: 4.4mm; color: var(--dark); }
    tr.total td.amt small { font-size: 3.6mm; }
    .right { flex: 1; border-left: .3mm solid #b9c6dd; padding-left: 5mm; }
    .merci { font-family: Georgia, serif; font-style: italic; color: var(--navy); font-size: 6.5mm; line-height: 1; }
    .merci small { display: block; font-size: 4mm; margin-top: .5mm; border-bottom: .4mm solid var(--gold); padding-bottom: 1mm; }
    .pts { margin-top: 1.5mm; font-size: 3mm; line-height: 1.2; }
    .pt { display: flex; align-items: center; gap: 2mm; margin-bottom: .8mm; }
    .pt svg { width: 5mm; height: 5mm; flex: none; }
    .contact { margin-top: 1.5mm; border-top: .3mm solid #b9c6dd; padding-top: 1.5mm; font-size: 3.2mm; line-height: 1.2; }
    .contact div { display: flex; align-items: center; gap: 2mm; margin-bottom: 1mm; }
    .contact svg { width: 4mm; height: 4mm; flex: none; }
    .contact em { font-family: Georgia, serif; color: var(--navy); font-size: 3.2mm; display: block; margin-top: .5mm; text-align: right; }
    .footer { position: absolute; left: 0; right: 0; bottom: 0; height: 9mm; background: linear-gradient(100deg, var(--dark) 0 55%, #2a58b8 100%); clip-path: ellipse(75% 100% at 50% 100%); border-top: .8mm solid var(--gold); }
    .thanks { position: absolute; left: 12mm; bottom: 10mm; font-family: Georgia, serif; font-style: italic; color: var(--navy); font-size: 5mm; transform: rotate(-4deg); border-bottom: .4mm solid var(--gold); }
    .center-logo { position: absolute; left: 50%; bottom: 3mm; transform: translateX(-50%); text-align: center; color: #fff; font-size: 3.4mm; font-weight: 700; z-index: 2; }
</style>
</head>
<body>
<div class="page">
    <div class="top">
        <div class="brand">${logoImg}<div class="n">${schoolName.replace(/(\S+)$/, '<b>$1</b>')}</div><div class="c">${address.split(',')[0]}</div></div>
        <div class="mid">
            <div class="ar">معهد يوميد للدعم التربوي</div>
            <div class="fr">${schoolName}</div>
            <div class="tag">Ensemble pour votre réussite</div>
            <div class="langs">${flags}</div>
        </div>
        <div class="slogan"><div class="ar">بالعلم .. نصنع المستقبل</div></div>
    </div>
    <div class="strip">دروس الدعم والتقوية لجميع المواد وجميع المستويات</div>

    <div class="row">
        <div class="school"><b>${schoolName}</b>${[address, phone ? `Tél : ${phone}` : ''].filter(Boolean).join(' - ')}</div>
        <div class="title"><div class="fr${title.length > 15 ? ' long' : ''}">${title}</div><div class="ar">وصل أداء</div></div>
        <div class="numbox"><div><b>N° :</b> ${number}</div><div><b>Date :</b> ${date}</div></div>
    </div>

    <div class="body">
        <div class="left">
            <div class="field"><label>Client(e) :</label><span>${esc(receipt.issuedTo)}</span></div>
            <div class="field"><label>Paiement :</label><span>${paymentLine}</span></div>
            <table>
                <thead><tr><th colspan="2">Désignation</th><th>Montant (MAD)</th></tr></thead>
                <tbody>
                    ${rows}
                    <tr class="total"><td colspan="2">Total</td><td class="amt">${Number(receipt.totalAmount).toFixed(2)} <small>MAD</small></td></tr>
                </tbody>
            </table>
        </div>
        <div class="right">
            <div class="merci">Merci<small>pour votre confiance</small></div>
            <div class="pts">
                <div class="pt">${ICONS.cap}<span>Un encadrement de qualité</span></div>
                <div class="pt">${ICONS.people}<span>Des professeurs expérimentés (Professeurs de l'enseignement public)</span></div>
                <div class="pt">${ICONS.target}<span>Votre réussite est notre objectif</span></div>
                <div class="pt">${ICONS.hands}<span>Ensemble vers un avenir meilleur</span></div>
            </div>
            <div class="contact">
                ${address ? `<div>${ICONS.pin}${address}</div>` : ''}
                ${phone ? `<div>${ICONS.phone}${phone}</div>` : ''}
                <em>Apprendre aujourd'hui, réussir demain</em>
            </div>
        </div>
    </div>

    <div class="footer"></div>
</div>
</body>
</html>`;
}

export type SoutienPrintFormat = 'a5' | 'thermal';

export function buildSoutienThermalHtml(receipt: SoutienReceiptData, profile: SoutienSchoolProfile): string {
    const schoolName = esc(profile.schoolName || 'YOUMED Académie Privée');
    const address = esc([profile.address, profile.city].filter(Boolean).join(', '));
    const phone = esc(profile.phone || '');
    const number = esc(String(receipt.receiptNumber).replace(/.*\s/, ''));
    const title = esc(receipt.receiptTitle || 'Reçu de Soutien');
    const date = new Date(receipt.date).toLocaleDateString('fr-FR');
    const method = receipt.paymentMethod === 'Check' ? 'Chèque' : receipt.paymentMethod === 'Cash' ? 'Cash' : esc(String(receipt.paymentMethod));
    const paymentLine = receipt.paymentMethod === 'Check' && receipt.checkNumber ? `${method} n° ${esc(receipt.checkNumber)}` : method;
    const logo = profile.logo ? `<img class="logo" src="${esc(profile.logo)}" alt="" />` : '';
    const rows = receipt.items
        .map(i => `<tr><td>${esc(i.description)}</td><td class="a">${Number(i.amount).toFixed(2)}</td></tr>`)
        .join('');

    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${title} - ${number}</title>
<style>
    @page { size: 80mm auto; margin: 0; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body { width: 80mm; padding: 4mm 5mm 6mm; font-family: Arial, 'Segoe UI', sans-serif; color: #000; font-size: 11px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .c { text-align: center; }
    .logo { width: 16mm; height: 16mm; object-fit: contain; display: block; margin: 0 auto 1mm; }
    .ar { direction: rtl; font-weight: 800; font-size: 14px; }
    .name { font-weight: 900; font-size: 15px; letter-spacing: .5px; }
    .tag { font-style: italic; font-size: 10px; margin-top: 1px; }
    .sm { font-size: 10px; }
    .box { background: #000; color: #fff; border-radius: 6px; padding: 4px 6px; margin: 6px 0; text-align: center; }
    .box b { display: block; font-size: 14px; }
    .box span { direction: rtl; font-size: 11px; }
    .line { border-top: 1px dashed #000; margin: 6px 0; }
    .kv { display: flex; justify-content: space-between; font-weight: 700; }
    .f { margin: 2px 0; }
    .f b { display: inline-block; min-width: 17mm; }
    .f span { font-weight: 800; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; margin-top: 4px; border: 1px solid #000; }
    th { background: #000; color: #fff; padding: 3px 4px; font-size: 10px; text-align: left; }
    th.a, td.a { text-align: right; }
    td { padding: 3px 4px; border-top: 1px solid #000; font-size: 11px; }
    tr.t td { background: #ddd; font-weight: 900; font-size: 13px; border-top: 2px solid #000; }
    .thanks { font-style: italic; font-weight: 700; font-size: 12px; margin-top: 8px; }
    .end { border-top: 2px solid #000; margin-top: 8px; padding-top: 4px; }
</style>
</head>
<body>
    <div class="c">
        ${logo}
        <div class="ar">معهد يوميد للدعم التربوي</div>
        <div class="name">${schoolName}</div>
        <div class="tag">Ensemble pour votre réussite</div>
        <div class="sm">${[address, phone ? `Tél : ${phone}` : ''].filter(Boolean).join(' - ')}</div>
    </div>
    <div class="box"><b>${title}</b><span>وصل أداء</span></div>
    <div class="kv"><span>N° : ${number}</span><span>Date : ${date}</span></div>
    <div class="line"></div>
    <div class="f"><b>Client(e) :</b><span>${esc(receipt.issuedTo)}</span></div>
    <div class="f"><b>Paiement :</b><span>${paymentLine}</span></div>
    <table>
        <thead><tr><th>Désignation</th><th class="a">Montant (MAD)</th></tr></thead>
        <tbody>${rows}<tr class="t"><td>Total</td><td class="a">${Number(receipt.totalAmount).toFixed(2)} MAD</td></tr></tbody>
    </table>
    <div class="c thanks">Merci pour votre confiance</div>
    <div class="c end sm">Un encadrement de qualité<br/>Apprendre aujourd'hui, réussir demain</div>
</body>
</html>`;
}

export function printSoutienReceipt(
    receipt: SoutienReceiptData,
    profile: SoutienSchoolProfile,
    format: SoutienPrintFormat = 'a5'
) {
    profile = { ...profile, logo: absoluteAssetUrl(profile.logo) };
    const thermal = format === 'thermal';
    const printWindow = window.open('', '_blank', thermal ? 'width=420,height=700' : 'width=1000,height=720');
    if (!printWindow) return;

    printWindow.document.write(thermal ? buildSoutienThermalHtml(receipt, profile) : buildSoutienReceiptHtml(receipt, profile));
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 400);
}
