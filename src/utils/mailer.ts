import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';

export const mailReady = () => !!(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);

let transport: Transporter | null = null;
const getTransport = () => transport ||= nodemailer.createTransport({
    host: env.SMTP_HOST, port: env.SMTP_PORT, secure: env.SMTP_PORT === 465,
    requireTLS: env.SMTP_PORT !== 465 && env.NODE_ENV === 'production',
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    connectionTimeout: 10_000, socketTimeout: 15_000,
});

const escape = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

interface Mail { to: string; subject: string; lines: string[]; button?: { label: string; url: string }; code?: string }

// false when it could not be sent: the caller falls back on the link to copy
export const sendMail = async ({ to, subject, lines, button, code }: Mail): Promise<boolean> => {
    if (!mailReady()) return false;
    const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#0f172a">
<p style="font-size:22px;font-weight:bold;margin:0 0 20px"><span style="color:#063a7a">Arwa</span><span style="color:#f97316">Educ</span></p>
${lines.map(l => `<p style="line-height:1.6">${escape(l)}</p>`).join('')}
${button ? `<p style="margin:28px 0"><a href="${escape(button.url)}" style="background:#4f46e5;color:#fff;text-decoration:none;padding:14px 22px;border-radius:10px;font-weight:bold">${escape(button.label)}</a></p>` : ''}
${code ? `<p style="line-height:1.6">Ou saisissez ce code :</p><p style="font-family:monospace;font-size:17px;font-weight:bold;background:#f1f5f9;padding:12px;border-radius:8px">${escape(code)}</p>` : ''}
</div>`;
    const text = [...lines, button?.url, code && `Code : ${code}`].filter(Boolean).join('\n\n');
    try {
        await getTransport().sendMail({ from: `"ArwaEduc" <${env.MAIL_FROM}>`, to, subject, html, text });
        return true;
    } catch (e: any) {
        console.error('E-mail not sent:', e.code || e.message);
        return false;
    }
};
