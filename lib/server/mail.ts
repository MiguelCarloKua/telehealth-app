// The only place that sends email. It uses a provider over HTTPS when one is set up. While developing, or when MAIL_OUTBOX is set, it writes to a file instead.
import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

export interface Mail { to: string; subject: string; text: string }
const provider = () => (process.env.MAIL_API_KEY && process.env.MAIL_FROM ? { key: process.env.MAIL_API_KEY, from: process.env.MAIL_FROM, url: process.env.MAIL_API_URL || 'https://api.resend.com/emails' } : null);
const outbox = () => process.env.MAIL_OUTBOX || (process.env.NODE_ENV === 'development' ? '.outbox/mail.log' : '');

/** Links in emails start with APP_URL, never with what a request claims its address is, or a forged request could send someone a link to another site. */
export const appUrl = () => (process.env.APP_URL || (outbox() ? 'http://localhost:3000' : '')).replace(/\/+$/, '');
export const mailReady = () => !!((provider() && appUrl()) || outbox());

/** True when it was handed over. Never throws, and never logs who it was for or what it said. */
export async function sendMail({ to, subject, text }: Mail): Promise<boolean> {
  const service = provider();
  try {
    if (service && appUrl()) {
      const response = await fetch(service.url, {
        method: 'POST', signal: AbortSignal.timeout(10_000), headers: { Authorization: `Bearer ${service.key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: service.from, to: [to], subject: subject.replace(/[\r\n]+/g, ' '), text }),
      });
      if (!response.ok) console.warn(`[mail] the provider answered ${response.status}`);
      return response.ok;
    }
    const file = outbox();
    if (!file) { console.warn('[mail] not sent, because email is not set up. See .env.example.'); return false; }
    const target = path.resolve(/* turbopackIgnore: true */ file);
    await mkdir(path.dirname(target), { recursive: true });
    await appendFile(target, `${JSON.stringify({ at: new Date().toISOString(), to, subject, text })}\n`, { mode: 0o600 });
    return true;
  } catch (error) { console.warn('[mail] not sent', (error as Error).name); return false; }
}
