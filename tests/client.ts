// A browser stand-in for the tests: it keeps cookies and sends JSON.
export const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
export const PASSWORD = process.env.DEMO_PASSWORD ?? '';
export type Json = any; // eslint-disable-line @typescript-eslint/no-explicit-any

export class Client {
  /** Its own made-up address, so running the tests twice in an hour doesn't reach the limits for one address. */
  private from = Array.from({ length: 4 }, () => Math.floor(Math.random() * 65536).toString(16)).join(':');
  private jar = new Map<string, string>();
  get cookie() { return [...this.jar].map(([name, value]) => `${name}=${value}`).join('; '); }
  set cookie(all: string) { this.jar = new Map(all.split('; ').filter(Boolean).map((one) => [one.slice(0, one.indexOf('=')), one.slice(one.indexOf('=') + 1)])); }
  async call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<{ status: number; data: Json }> {
    const response = await this.raw(method, path, body === undefined ? undefined : JSON.stringify(body), { 'Content-Type': 'application/json', ...headers }), text = await response.text();
    let data: Json = text; try { data = JSON.parse(text); } catch { /* a page, not JSON */ }
    return { status: response.status, data };
  }
  async raw(method: string, path: string, body?: BodyInit, headers: Record<string, string> = {}) {
    const response = await fetch(BASE + path, { method, redirect: 'manual', headers: { Cookie: this.cookie, 'x-forwarded-for': `2001:db8::${this.from}`, ...headers }, body });
    for (const line of response.headers.getSetCookie()) {
      const [pair] = line.split(';'), at = pair.indexOf('='), name = pair.slice(0, at), value = pair.slice(at + 1);
      if (value) this.jar.set(name, value); else this.jar.delete(name);
    }
    return response;
  }
  async upload(path: string, bytes: Uint8Array, name: string, fields: Record<string, string> = {}): Promise<{ status: number; data: Json }> {
    const form = new FormData(); form.set('file', new Blob([new Uint8Array(bytes)]), name);
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    const response = await this.raw('POST', path, form);
    return { status: response.status, data: await response.json().catch(() => null) };
  }
  get = (path: string) => this.call('GET', path);
  post = (path: string, body: unknown = {}) => this.call('POST', path, body);
  patch = (path: string, body: unknown = {}) => this.call('PATCH', path, body);
  put = (path: string, body: unknown = {}) => this.call('PUT', path, body);
  del = (path: string, body: unknown = {}) => this.call('DELETE', path, body);
}
export const nobody = new Client();
/** Empties nothing but the sample accounts, and puts them back. */
export async function reseed() {
  const seeded = await nobody.call('POST', '/api/seed', {}, { 'x-seed-secret': process.env.SEED_SECRET ?? '' });
  if (seeded.status !== 200) throw new Error(`Seeding failed: ${JSON.stringify(seeded.data)}`);
}
export async function login(email: string, password = PASSWORD) {
  const who = new Client(), { status, data } = await who.post('/api/auth/login', { email: email.includes('@') ? email : `${email}@linkod.example`, password });
  if (status !== 200) throw new Error(`${email} could not log in: ${JSON.stringify(data)}`);
  return who;
}
