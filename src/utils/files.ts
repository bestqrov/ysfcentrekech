import { Response } from 'express';

// Files sent by users come from our own address: a web page or an SVG among them
// would run with the reader's session. Only harmless types open in the browser,
// the others are downloaded.
const OPEN = /^(application\/pdf|image\/(png|jpe?g|webp|gif)|audio\/[\w.+-]+|video\/(mp4|webm|quicktime))$/;
const KEEP = /^(application\/(msword|zip|rtf|vnd\.[\w.+-]+)|text\/(plain|csv))$/;

export const safeMime = (mime: unknown): string => {
    const m = String(mime || '').toLowerCase().split(';')[0].trim();
    return OPEN.test(m) || KEEP.test(m) ? m : 'application/octet-stream';
};

export const sendFile = (res: Response, f: { mimeType: string; fileName: string; buffer: Buffer }) => {
    const mime = safeMime(f.mimeType);
    res.removeHeader('Content-Security-Policy'); // the PDF reader of some browsers refuses it
    res.setHeader('Content-Type', mime);
    res.setHeader('Content-Disposition', `${OPEN.test(mime) ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.fileName).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16))}`);
    res.send(f.buffer);
};
