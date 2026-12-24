// Codes from an authenticator app: RFC 6238 with SHA-1, 6 digits and 30 seconds, which is what those apps expect.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP = 30_000;

export function base32(bytes: Uint8Array) {
  let bits = 0, value = 0, out = '';
  for (const byte of bytes) { value = (value << 8) | byte; bits += 8; while (bits >= 5) { out += LETTERS[(value >>> (bits - 5)) & 31]; bits -= 5; } value &= 255; }
  return bits ? out + LETTERS[(value << (5 - bits)) & 31] : out;
}
export function fromBase32(text: string) {
  let bits = 0, value = 0; const out: number[] = [];
  for (const letter of text.toUpperCase()) { const i = LETTERS.indexOf(letter); if (i < 0) continue; value = (value << 5) | i; bits += 5; if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; } value &= 255; }
  return Buffer.from(out);
}
export const newSecret = () => base32(randomBytes(20));
export function codeAt(secret: string, step: number) {
  const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(step));
  const sign = createHmac('sha1', fromBase32(secret)).update(counter).digest(), from = sign[19] & 15;
  return String((sign.readUInt32BE(from) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
/** The time step the code belongs to, or null. One step either way is allowed for clocks that are a little off. */
export function matchCode(secret: string, code: string, now = Date.now()) {
  if (!/^\d{6}$/.test(code)) return null;
  const step = Math.floor(now / STEP), given = Buffer.from(code);
  return [step, step - 1, step + 1].filter((value) => timingSafeEqual(Buffer.from(codeAt(secret, value)), given))[0] ?? null;
}
export const setupLink = (email: string, secret: string) => `otpauth://totp/LinKod:${encodeURIComponent(email.slice(0, 60))}?secret=${secret}&issuer=LinKod`;

/** Ten codes of 50 random bits, for when the phone is gone. */
export const newRecoveryCodes = () => Array.from({ length: 10 }, () => { const code = base32(randomBytes(7)).slice(0, 10).toLowerCase(); return `${code.slice(0, 5)}-${code.slice(5)}`; });
export const plainRecovery = (code: string) => code.toLowerCase().replace(/[^a-z2-7]/g, '');

const key = () => { const secret = process.env.APP_SECRET ?? ''; return secret.length >= 32 ? createHash('sha256').update(`two-step|${secret}`).digest() : null; };
/** Two-step login needs APP_SECRET, so a copy of the database alone can't make codes. */
export const canEncrypt = () => key() !== null;
export function encrypt(text: string) {
  const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key()!, iv);
  return Buffer.concat([iv, cipher.update(text, 'utf8'), cipher.final(), cipher.getAuthTag()]).toString('base64');
}
export function decrypt(stored: string) {
  const all = Buffer.from(stored, 'base64'), open = createDecipheriv('aes-256-gcm', key()!, all.subarray(0, 12), { authTagLength: 16 });
  open.setAuthTag(all.subarray(-16));
  return Buffer.concat([open.update(all.subarray(12, -16)), open.final()]).toString('utf8');
}
