import type { CertificateTexts } from './certificateTexts';

// Font and size of each printed text, kept beside it: { signature: '…', signatureStyle: 'AMIRI:120' }.
// The same list is checked again in src/modules/certificates/certificates.texts.ts
export const FONTS = {
    CAIRO: { label: 'Cairo', css: 'Cairo', script: 'arabic' },
    AMIRI: { label: 'Amiri (naskh)', css: 'Amiri', script: 'arabic' },
    RUQAA: { label: 'Aref Ruqaa (roqa)', css: "'Aref Ruqaa'", script: 'arabic' },
    KUFI: { label: 'Reem Kufi (koufi)', css: "'Reem Kufi'", script: 'arabic' },
    MESSIRI: { label: 'El Messiri', css: "'El Messiri'", script: 'arabic' },
    CINZEL: { label: 'Cinzel', css: 'Cinzel', script: 'latin' },
    PLAYFAIR: { label: 'Playfair Display', css: "'Playfair Display'", script: 'latin' },
    VIBES: { label: 'Great Vibes (manuscrite)', css: "'Great Vibes'", script: 'latin' },
    MONTSERRAT: { label: 'Montserrat', css: 'Montserrat', script: 'latin' },
    ARIAL: { label: 'Arial', css: 'Arial,Helvetica', script: 'latin' },
} as const;
export type FontId = keyof typeof FONTS;
export const TALL: FontId[] = ['AMIRI', 'RUQAA']; // letters that go far below the line
export const SIZE = { min: 60, max: 150, step: 5 }; // % of the original size

export const STYLED = [
    'titleSuccess', 'titleParticipation', 'titleAppreciation', 'medalSuccess', 'medalParticipation', 'medalAppreciation', 'introWaves', 'introGeometric',
    'cinF', 'cinM', 'successF', 'successM', 'participationF', 'participationM', 'appreciationF', 'appreciationM', 'mention', 'hours', 'period', 'periodStart', 'periodEnd',
    'signature', 'dateLabel', 'issuedOn', 'scan', 'schoolTitle', 'schoolIntro', 'schoolSentence', 'schoolSignature', 'schoolPlace', 'schoolDate', 'name', 'training',
] as const;
export type Styled = (typeof STYLED)[number];
export type StyleKey = `${Styled}Style`;
export const STYLE_KEYS = STYLED.map(k => `${k}Style` as StyleKey);
export const styleKeyOf = (key: string): StyleKey | null => ((STYLED as readonly string[]).includes(key) ? (`${key}Style` as StyleKey) : null);

export const readStyle = (value?: string): { font: FontId | ''; size: number } => {
    const [font, size] = (value || '').split(':');
    return { font: font in FONTS ? (font as FontId) : '', size: Number(size) || 100 };
};
export const makeStyle = (font: FontId | '', size: number) => (!font && size === 100 ? '' : `${font}:${size}`);
export const familyOf = (font: FontId | '') => (font ? `${FONTS[font].css},Cairo,Tahoma,sans-serif` : '');
export const changedStyles = (texts: Partial<CertificateTexts>, from: Partial<CertificateTexts>) =>
    Object.fromEntries(STYLE_KEYS.filter(k => (texts[k] || '') !== (from[k] || '')).map(k => [k, texts[k] || '']));

export const FONT_FACES = (origin: string) => {
    const arabic = 'U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFC', latin = 'U+0000-00FF,U+0131,U+0152-0153,U+2000-206F';
    return ([
        ['Cairo', 'cairo-arabic-400-800', '400 800', arabic], ['Cairo', 'cairo-latin-400-800', '400 800', latin],
        // A single weight given for the whole range: the browser must not thicken it by itself
        ['Cinzel', 'cinzel-latin-700-normal', '400 800', latin], ['Great Vibes', 'great-vibes-latin-400', '400 800', latin],
        ['Amiri', 'amiri-arabic-400', '400', arabic], ['Amiri', 'amiri-arabic-700', '700 800', arabic], ['Amiri', 'amiri-latin-400', '400', latin], ['Amiri', 'amiri-latin-700', '700 800', latin],
        ['Aref Ruqaa', 'aref-ruqaa-arabic-400', '400', arabic], ['Aref Ruqaa', 'aref-ruqaa-arabic-700', '700 800', arabic],
        ['Reem Kufi', 'reem-kufi-arabic', '400 700', arabic], ['El Messiri', 'el-messiri-arabic', '400 700', arabic],
        ['Playfair Display', 'playfair-latin', '400 900', latin], ['Montserrat', 'montserrat-latin', '100 900', latin],
    ]).map(([family, file, weight, range]) => `@font-face{font-family:'${family}';src:url(${origin}/assets/fonts/${file}.woff2);font-weight:${weight};unicode-range:${range}}`).join('\n');
};

// After drawing: a text whose font or size was changed is measured, and made smaller when
// it leaves its line or pushes the page down onto the signature. Others are not touched.
export const fitStyledTexts = (doc: Document) => {
    const px = (el: Element) => parseFloat(doc.defaultView!.getComputedStyle(el).fontSize);
    doc.querySelectorAll<HTMLElement>('.page').forEach(page => {
        const unit = page.getBoundingClientRect().width / 1400;
        const styled = Array.from(page.querySelectorAll<HTMLElement>('.fx'));
        // The title of the school's model stays between the logo and the line below
        const title = page.querySelector<HTMLElement>('.s-title .fx');
        if (title && px(title) > 92) title.style.fontSize = `${92 / px(title.parentElement!)}em`;
        const name = page.querySelector<HTMLElement>('h2:has(.tall),.s-name:has(.tall)');
        if (name) name.style.cssText += name.matches('h2') ? ';padding-bottom:.28em' : ';margin-top:-12px';
        new Set(styled.map(el => el.closest<HTMLElement>('p,h1,h2,h3,small,.band,.under')).filter(Boolean)).forEach(host => {
            const range = doc.createRange();
            range.selectNodeContents(host!);
            const room = (host!.matches('.under') ? host!.parentElement! : host!).getBoundingClientRect().width * (host!.matches('.band') ? 0.92 : 1);
            const width = range.getBoundingClientRect().width;
            if (width > room) host!.style.fontSize = `${Math.floor(px(host!) * (room / width) * 10) / 10}px`;
        });
        page.querySelectorAll<SVGTextElement>('text[data-room]').forEach(el => {
            const width = el.getBBox().width, room = Number(el.dataset.room);
            if (el.style.fontSize && width > room) el.style.fontSize = `${(parseFloat(el.style.fontSize) * room) / width}px`;
        });
        const block = page.querySelector('.in');
        if (!block) return;
        const inside = styled.filter(el => block.contains(el));
        const limit = Math.min(...Array.from(page.querySelectorAll('.sign,.middle')).map(el => el.getBoundingClientRect().top)) - (page.matches('.geometric') ? 32 * unit : 0); // its medal is higher
        const sizeOf = (el: HTMLElement) => parseFloat(el.style.fontSize) || 1; // in em
        while (block.getBoundingClientRect().bottom > limit && inside.some(el => sizeOf(el) > 1)) inside.forEach(el => { if (sizeOf(el) > 1) el.style.fontSize = `${Math.max(1, sizeOf(el) - 0.05)}em`; });
        if (name && block.getBoundingClientRect().bottom > limit) name.style.paddingBottom = '';
    });
};
