// The second half of the API tests: settings, logins, family, medicines, documents, reminders and the rest. See "Tests" in README.md.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import test, { after, before } from 'node:test';
import mongoose from 'mongoose';
import { codeAt } from '../lib/server/totp.ts';
import { Client, login, nobody, PASSWORD, reseed, type Json } from './client.ts';

let ligaya: Client, ramil: Client, belinda: Client, magbanua: Client, marasigan: Client, dimasupil: Client, malaya: Client, admin: Client;
const id: Record<string, string> = {};
const PDF = Buffer.from('%PDF-1.4\n%%EOF\nsecret-blood-type'), rows = (name: string) => mongoose.connection.collection(name), oid = (value: string) => new mongoose.Types.ObjectId(value);
const manila = (minutes: number) => new Date(Date.now() + 8 * 3600_000 + minutes * 60_000).toISOString();
const stamp = () => String(Date.now()).slice(-6) + String(Math.floor(Math.random() * 90) + 10);
const statuses = async (calls: Promise<{ status: number }>[]) => (await Promise.all(calls)).map(({ status }) => status);

/** The newest email to an address. The outbox is only ever a file on the server. */
async function mailTo(email: string, subject: RegExp, skip = 0) {
  for (let i = 0; i < 40; i++) {
    const lines = (await readFile(process.env.MAIL_OUTBOX!, 'utf8').catch(() => '')).split('\n').filter(Boolean).map((line) => JSON.parse(line)).filter((mail) => mail.to === email && subject.test(mail.subject));
    if (lines.length > skip) return lines.at(-1) as { subject: string; text: string };
    await new Promise((done) => setTimeout(done, 100));
  }
  return null;
}
const tokenIn = (mail: { text: string } | null) => mail?.text.match(/#(\S+)/)?.[1] ?? '';
async function signUp(role: 'patient' | 'doctor' = 'patient') {
  const who = new Client(), n = stamp(), email = `f${n}@linkod.example`;
  const more = role === 'patient' ? { birthday: '1990-01-01', gender: 'other' } : { specialty: 'Pulmonology', license: `F${n}` };
  assert.equal((await who.post('/api/auth/register', { role, first: 'Test', last: 'Person', email, phone: `+6399${n}`, password: 'secret-123', ...more })).status, 200);
  return { who, email };
}

before(async () => {
  await reseed();
  await mongoose.connect(process.env.MONGODB_URI!);
  [ligaya, ramil, belinda, magbanua, marasigan, dimasupil, malaya] = await Promise.all(['ligaya', 'ramil', 'belinda', 'magbanua', 'marasigan', 'dimasupil', 'malaya'].map((name) => login(name)));
  const made = execFileSync(process.execPath, ['scripts/admin.mjs', 'admin@linkod.example', 'Test', 'Admin'], { encoding: 'utf8' });
  admin = await login('admin@linkod.example', made.match(/Password: (\S+)/)![1]);
  for (const [name, who] of [['ligaya', ligaya], ['ramil', ramil], ['magbanua', magbanua], ['marasigan', marasigan], ['dimasupil', dimasupil]] as const) id[name] = (await who.get('/api/me')).data.id;
  const [family, visits, live, files, referrals, waits] = await Promise.all([ligaya.get('/api/family'), ligaya.get('/api/appointments'), belinda.get('/api/appointments'), ligaya.get('/api/documents'), ligaya.get('/api/referrals'), ligaya.get('/api/waitlist')]);
  id.bituin = family.data.find((p: Json) => p.first === 'Bituin').id; id.soledad = family.data.find((p: Json) => p.first === 'Soledad').id;
  id.next = visits.data.find((v: Json) => v.own && v.status === 'scheduled').id; id.live = live.data.find((v: Json) => v.status === 'in_progress').id;
  id.childVisit = visits.data.find((v: Json) => v.patient.id === id.bituin).id;
  id.blood = files.data.documents.find((f: Json) => f.kind === 'pdf').id; id.rash = files.data.documents.find((f: Json) => f.kind === 'png').id;
  id.medicine = (await ligaya.get('/api/medicines')).data.find((m: Json) => m.running).id; id.prescription = (await ligaya.get('/api/records')).data.prescriptions[0].id;
  id.referral = referrals.data[0].id; id.wait = waits.data[0].id; id.refill = (await magbanua.get('/api/refills')).data[0].id; id.template = (await magbanua.get('/api/templates')).data[0].id;
});
after(() => mongoose.disconnect());

test('everything a patient owns is closed to other patients, doctors, waiting doctors and admins', async () => {
  const own: [string, string, Json?][] = [
    ['GET', `/api/medicines?for=${id.bituin}`], ['GET', `/api/documents?for=${id.bituin}`], ['GET', `/api/activity?for=${id.ligaya}`], ['GET', `/api/records?for=${id.bituin}`],
    ['PATCH', `/api/family/${id.bituin}`, { weight: 2 }], ['DELETE', `/api/family/${id.bituin}`, { password: PASSWORD }],
    ['PATCH', `/api/medicines/${id.medicine}`, { stopped: true }], ['POST', `/api/medicines/${id.medicine}/doses`, { part: 'evening' }], ['POST', `/api/medicines/${id.medicine}/refill`, {}],
    ['PATCH', `/api/documents/${id.blood}`, { name: 'Mine' }], ['DELETE', `/api/documents/${id.blood}`], ['DELETE', `/api/waitlist/${id.wait}`], ['DELETE', `/api/referrals/${id.referral}`], ['GET', `/api/prescriptions/${id.prescription}`],
    ['POST', '/api/waitlist', { doctorId: id.dimasupil, date: manila(0).slice(0, 10), for: id.bituin }], ['POST', '/api/appointments', { doctorId: id.magbanua, date: '2030-01-01', startTime: '09:00', type: 'video', reason: 'x', for: id.bituin }],
    ['POST', '/api/ai/recommend', { message: 'fever', for: id.bituin }],
  ];
  for (const [method, path, body] of own) {
    assert.equal((await ramil.call(method, path, body)).status, 404, `another patient: ${method} ${path}`);
    for (const [name, who] of [['doctor', magbanua], ['waiting doctor', malaya], ['admin', admin]] as const) assert.equal((await who.call(method, path, body)).status, 403, `${name}: ${method} ${path}`);
  }
  for (const who of [ramil, dimasupil]) for (const path of [`/api/documents/${id.blood}`, `/api/appointments/${id.childVisit}`, `/api/appointments/${id.next}/calendar`]) assert.equal((await who.get(path)).status, 404, path);
  for (const who of [malaya, admin]) for (const path of [`/api/documents/${id.blood}`, `/api/appointments/${id.childVisit}`, `/api/appointments/${id.next}/calendar`, '/api/referrals', `/api/doctors/${id.magbanua}`]) assert.equal((await who.get(path)).status, 403, path);
  for (const who of [malaya, admin, magbanua]) assert.equal((await who.put(`/api/doctors/${id.marasigan}/save`)).status, 403);
  assert.equal((await ligaya.get('/api/documents')).data.documents.length, 2, 'nothing was changed by the tries');
});
test('a doctor’s own tools are closed to everyone else', async () => {
  const own: [string, string, Json?][] = [['GET', '/api/templates'], ['POST', '/api/templates', { name: 'x', advice: 'y' }], ['PATCH', `/api/templates/${id.template}`, { name: 'x', advice: 'y' }], ['DELETE', `/api/templates/${id.template}`], ['GET', '/api/refills'], ['PATCH', `/api/refills/${id.refill}`, { action: 'approve', duration: '30 days' }],
    ['GET', `/api/patients/${id.ramil}/private-note`], ['PUT', `/api/patients/${id.ramil}/private-note`, { text: 'x' }], ['POST', '/api/referrals', { patientId: id.ramil, doctorId: id.magbanua, reason: 'x' }], ['GET', `/api/patients/${id.ramil}`]];
  for (const [method, path, body] of own) for (const [name, who] of [['patient', ramil], ['waiting doctor', malaya], ['admin', admin]] as const) assert.equal((await who.call(method, path, body)).status, 403, `${name}: ${method} ${path}`);
  assert.deepEqual((await dimasupil.get('/api/templates')).data, []);
  assert.deepEqual(await statuses([dimasupil.patch(`/api/templates/${id.template}`, { name: 'x', advice: 'y' }), dimasupil.del(`/api/templates/${id.template}`), dimasupil.patch(`/api/refills/${id.refill}`, { action: 'approve', duration: '30 days' })]), [404, 404, 404]);
  const stranger = id.soledad; // Dr. Marasigan never saw her
  assert.deepEqual(await statuses([marasigan.get(`/api/patients/${stranger}/private-note`), marasigan.put(`/api/patients/${stranger}/private-note`, { text: 'x' }), marasigan.post('/api/referrals', { patientId: stranger, doctorId: id.magbanua, reason: 'x' }), marasigan.post('/api/prescriptions', { patientId: stranger, medicines: [{ name: 'A', dosage: '1', frequency: 'Once a day', duration: '1 day' }] })]), [404, 404, 404, 404]);
});
test('templates and private notes are kept, and patients never see a private note', async () => {
  const made = (await magbanua.post('/api/templates', { name: 'Test', advice: 'Rest.' })).data;
  assert.equal((await magbanua.patch(`/api/templates/${made.id}`, { name: 'Test 2', advice: 'Rest more.' })).data.advice, 'Rest more.');
  assert.equal((await magbanua.del(`/api/templates/${made.id}`)).status, 200);
  assert.equal((await magbanua.post('/api/templates', { name: 'Empty' })).status, 400);
  assert.equal((await magbanua.put(`/api/patients/${id.ligaya}/private-note`, { text: 'zebra-private' })).status, 200);
  assert.equal((await magbanua.get(`/api/patients/${id.ligaya}/private-note`)).data.text, 'zebra-private');
  assert.equal((await marasigan.get(`/api/patients/${id.ligaya}/private-note`)).data.text, '', 'other doctors of the same patient don’t see it');
  for (const path of ['/api/me', '/api/records', '/api/activity', `/api/appointments/${id.next}`]) assert.ok(!JSON.stringify((await ligaya.get(path)).data).includes('zebra-private'), path);
  assert.ok(!(await (await ligaya.raw('POST', '/api/me/download', JSON.stringify({ password: PASSWORD }))).text()).includes('zebra-private'));
});

test('settings are checked, saved field by field, and kept by role', async () => {
  const saved = (await ligaya.patch('/api/me/settings', { look: { theme: 'dark' } })).data;
  assert.deepEqual(saved.look, { theme: 'dark', text: 'normal', motion: 'normal' });
  await Promise.all([ligaya.patch('/api/me/settings', { look: { text: 'large' } }), ligaya.patch('/api/me/settings', { remind: [2880, 30] }), ligaya.patch('/api/me/settings', { notify: { records: { email: true } } })]);
  const now = (await ligaya.get('/api/me')).data.settings;
  assert.deepEqual([now.look.theme, now.look.text, now.remind, now.notify.records], ['dark', 'large', [2880, 30], { app: true, email: true }], 'saves at the same moment keep each other');
  const bad: Json[] = [{}, { role: 'admin' }, { look: { theme: 'pink' } }, { remind: [5] }, { notify: { security: { email: false } } }, { notify: { reminders: { app: false } } }, { notify: { 'visits.x': { app: true } } }, { privacy: { contact: 'yes' } }, { doseTimes: { morning: '20:00', noon: '12:00', evening: '18:00', bedtime: '21:00' } }, { look: { $set: 1 } }];
  for (const body of bad) assert.equal((await ligaya.patch('/api/me/settings', body)).status, 400, JSON.stringify(body));
  assert.equal((await magbanua.patch('/api/me/settings', { privacy: { contact: false } })).status, 400);
  assert.equal((await admin.patch('/api/me/settings', { remind: [60] })).status, 400);
  assert.equal((await malaya.patch('/api/me/settings', { look: { theme: 'dark' } })).status, 200, 'a waiting doctor still has settings');
  assert.match(await (await ligaya.raw('GET', '/patient/dashboard')).text(), /text\\":\\"large/, 'the page is sent with the choice');
  await ligaya.patch('/api/me/settings', { look: { theme: 'light', text: 'normal' }, remind: [1440, 60] });
});
test('a doctor’s practice settings decide what can be booked', async () => {
  const slots = async () => (await ligaya.get(`/api/doctors/${id.magbanua}/slots`)).data as { date: string; times: string[] }[];
  const day = (await slots()).slice(6).find((d) => d.times.length > 10)!;
  assert.equal((await magbanua.patch('/api/me', { buffer: 15, pause: { startTime: '12:00', endTime: '13:00' }, fee: 750, languages: ['Filipino', 'Waray'], offers: ['video'] })).status, 200);
  assert.deepEqual((await slots()).find((d) => d.date === day.date)!.times.slice(0, 5), ['09:00', '09:45', '10:30', '11:15', '13:00']);
  const ask = { doctorId: id.magbanua, date: day.date, reason: 'Fever' };
  assert.deepEqual(await statuses([ligaya.post('/api/appointments', { ...ask, type: 'video', startTime: '12:30' }), ligaya.post('/api/appointments', { ...ask, type: 'live_chat', startTime: '09:00' })]), [409, 409]);
  const visit = (await ligaya.post('/api/appointments', { ...ask, type: 'video', startTime: '09:45' })).data;
  await magbanua.patch('/api/me', { fee: 900 });
  assert.equal((await ligaya.get(`/api/appointments/${visit.id}`)).data.visit.fee, 750, 'the fee is the one shown when booking');
  const shown = (await ligaya.get('/api/doctors')).data.doctors.find((d: Json) => d.id === id.magbanua);
  assert.deepEqual([shown.fee, shown.languages, shown.offers], [900, ['Filipino', 'Waray'], ['video']]);
  for (const body of [{ fee: -1 }, { languages: ['Klingon'] }, { offers: [] }, { buffer: 7 }, { pause: { startTime: '13:00', endTime: '12:00' } }]) assert.equal((await magbanua.patch('/api/me', body)).status, 400, JSON.stringify(body));
  await ligaya.patch(`/api/appointments/${visit.id}`, { action: 'cancel' });
  await magbanua.patch('/api/me', { buffer: 0, pause: null, fee: 500, languages: ['Filipino', 'English'], offers: ['video', 'live_chat'] });
});
test('privacy choices are followed when a doctor opens a file', async () => {
  const file = async () => (await magbanua.get(`/api/patients/${id.ligaya}`)).data;
  assert.ok((await file()).notes.some((n: Json) => n.doctor.last === 'Marasigan'));
  await ligaya.patch('/api/me/settings', { privacy: { otherNotes: false, contact: false } });
  const seen = await file();
  assert.deepEqual([seen.notes.length, seen.email, seen.phone, seen.partial], [0, '', '', true]);
  const child = (await magbanua.get(`/api/patients/${id.soledad}`)).data;
  assert.deepEqual([child.email, child.phone], ['', ''], 'the same choice covers family');
  assert.match(child.contact, /Ligaya Manalastas looks after/);
  await ligaya.patch('/api/me/settings', { privacy: { otherNotes: true, contact: true } });
});
test('opening a file is written down for the patient, and only by the server', async () => {
  const latest = async () => (await ligaya.get('/api/activity')).data.opened as Json[];
  await magbanua.get(`/api/patients/${id.ligaya}`); await magbanua.get(`/api/patients/${id.ligaya}?glance=yes`); await magbanua.raw('GET', `/api/documents/${id.blood}`);
  const now = (await latest()).filter((o) => Date.now() - Date.parse(o.at) < 60_000);
  assert.deepEqual(now.map((o) => o.what).sort(), ['document', 'file', 'glance']);
  assert.ok(now.every((o) => o.doctor === 'Dr. Bayani Magbanua'));
  const count = (await latest()).length;
  await marasigan.raw('GET', `/api/documents/${id.blood}`);
  assert.equal((await latest()).length, count, 'a refused try opens nothing');
  assert.deepEqual(await statuses([ligaya.post('/api/activity', {}), ligaya.del('/api/activity')]), [405, 405]);
});

test('devices are listed, and each can be logged out', async () => {
  const phone = await login('belinda'), laptop = await login('belinda');
  const list = (await belinda.get('/api/me/devices')).data as Json[];
  assert.deepEqual([list.length, list.filter((d) => d.current).length], [3, 1]);
  assert.ok(!JSON.stringify(list).includes('token'));
  const theirs = (await phone.get('/api/me/devices')).data.find((d: Json) => d.current).id;
  assert.equal((await ramil.del(`/api/me/devices/${theirs}`)).status, 404, 'not someone else’s');
  assert.equal((await belinda.del(`/api/me/devices/${theirs}`)).status, 200);
  assert.deepEqual(await statuses([phone.get('/api/me'), laptop.get('/api/me')]), [401, 200]);
  assert.equal((await belinda.del('/api/me/devices')).status, 200);
  assert.deepEqual(await statuses([laptop.get('/api/me'), belinda.get('/api/me')]), [401, 200]);
  const kept = await rows('sessions').find({}).toArray(), token = belinda.cookie.split('.').at(-1)!;
  assert.ok(kept.every((row) => /^[0-9a-f]{64}$/.test(row.token) && row.token !== token), 'only hashes are stored');
});
test('a password reset link works once, and nobody learns whether an email has an account', async () => {
  const { who, email } = await signUp(), other = await login(email, 'secret-123');
  const [real, ghost] = await Promise.all([nobody.post('/api/auth/forgot', { email }), nobody.post('/api/auth/forgot', { email: `ghost${stamp()}@linkod.example` })]);
  assert.deepEqual([real.status, real.data], [ghost.status, ghost.data]);
  const mail = await mailTo(email, /choose a new password/), token = tokenIn(mail);
  assert.ok(token.length > 40 && !JSON.stringify(real.data).includes(token));
  assert.match(mail!.text, new RegExp(`${process.env.APP_URL}/auth/reset#`), 'the link never uses the address a request claims');
  assert.ok(!(await rows('onetimetokens').find({}).toArray()).some((row) => row.token === token), 'only a hash is stored');
  assert.equal((await nobody.post('/api/auth/reset', { token, password: 'short' })).status, 400);
  assert.deepEqual((await statuses([nobody.post('/api/auth/reset', { token, password: 'secret-456' }), nobody.post('/api/auth/reset', { token, password: 'secret-789' })])).sort(), [200, 400], 'one use, even at the same moment');
  assert.deepEqual(await statuses([who.get('/api/me'), other.get('/api/me')]), [401, 401], 'every device is logged out');
  assert.equal((await nobody.post('/api/auth/login', { email, password: 'secret-123' })).status, 401);
  // An old link
  await nobody.post('/api/auth/forgot', { email }); const late = tokenIn(await mailTo(email, /choose a new password/, 1));
  await rows('onetimetokens').updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
  for (const bad of [late, '', null, { $ne: '' }, 'x'.repeat(43)]) assert.equal((await nobody.post('/api/auth/reset', { token: bad, password: 'secret-456' })).status, 400);
});
test('emails are confirmed by link, and changing one needs the password and the new inbox', async () => {
  const { who, email } = await signUp(), next = `n${stamp()}@linkod.example`;
  assert.equal((await who.get('/api/me')).data.emailConfirmed, false);
  const token = tokenIn(await mailTo(email, /confirm your email/));
  assert.equal((await nobody.post('/api/auth/reset', { token, password: 'secret-456' })).status, 400, 'one kind of link can’t do the other’s job');
  assert.deepEqual(await statuses([nobody.post('/api/auth/confirm', { token })]), [200]);
  assert.equal((await nobody.post('/api/auth/confirm', { token })).status, 400);
  assert.equal((await who.get('/api/me')).data.emailConfirmed, true);
  assert.equal((await who.post('/api/me/email', { email: next, password: 'wrong' })).status, 400);
  assert.equal((await who.post('/api/me/email', { email: next, password: 'secret-123' })).status, 200);
  assert.equal((await who.get('/api/me')).data.email, email, 'nothing changes until the link is opened');
  assert.equal((await nobody.post('/api/auth/confirm', { token: tokenIn(await mailTo(next, /confirm your email/)) })).status, 200);
  assert.equal((await who.get('/api/me')).data.email, next);
  assert.ok(await mailTo(email, /your email was changed/), 'the old address is told');
  const taken = await who.post('/api/me/email', { email: 'ligaya@linkod.example', password: 'secret-123' });
  assert.equal(taken.status, 200, 'it doesn’t say that the address is taken');
  assert.ok(await mailTo('ligaya@linkod.example', /already have an account/));
});
test('changing the password cancels links that were asked for before it', async () => {
  const { who, email } = await signUp(), other = `n${stamp()}@linkod.example`;
  assert.equal((await who.post('/api/me/email', { email: other, password: 'secret-123' })).status, 200);
  const token = tokenIn(await mailTo(other, /confirm your email/));
  assert.ok(token);
  assert.equal((await who.patch('/api/me', { password: 'secret-123', newPassword: 'secret-456' })).status, 200);
  assert.equal((await nobody.post('/api/auth/confirm', { token })).status, 400, 'someone who got in earlier can’t finish moving the account to their own email');
  assert.equal((await who.get('/api/me')).data.email, email);
});
test('two-step login asks for a code, and each code works once', async () => {
  const { who, email } = await signUp(), change = (body: Json) => who.post('/api/me/two-step', body), ask = () => new Client();
  assert.equal((await change({ action: 'start', password: 'wrong' })).status, 400);
  const { secret } = (await change({ action: 'start', password: 'secret-123' })).data, step = Math.floor(Date.now() / 30_000);
  assert.equal((await ask().post('/api/auth/login', { email, password: 'secret-123' })).data.role, 'patient', 'not on until a code was typed');
  assert.equal((await change({ action: 'confirm', code: '000000' })).status, 400);
  const codes = (await change({ action: 'confirm', code: codeAt(secret, step) })).data.codes as string[];
  assert.equal(codes.length, 10);
  const row = await rows('users').findOne({ email });
  assert.ok(!JSON.stringify(row).includes(secret) && !row!.recoveryCodes.includes(codes[0]), 'the key is encrypted and codes are hashed');
  assert.ok(!JSON.stringify((await who.get('/api/me')).data).includes(row!.twoStep.secret));
  const first = ask(), half = await first.post('/api/auth/login', { email, password: 'secret-123' });
  assert.equal(half.data.role, undefined);
  assert.equal((await first.get('/api/me')).status, 401, 'the password alone opens nothing');
  assert.equal((await first.post('/api/auth/login/code', { code: codeAt(secret, step) })).status, 400, 'the code used for setting up is spent');
  assert.equal((await first.post('/api/auth/login/code', { code: codeAt(secret, step + 1) })).status, 200);
  assert.equal((await first.get('/api/me')).status, 200);
  const second = ask(); await second.post('/api/auth/login', { email, password: 'secret-123' });
  assert.equal((await second.post('/api/auth/login/code', { code: codeAt(secret, step + 1) })).status, 400, 'not twice');
  assert.equal((await second.post('/api/auth/login/code', { code: codes[3].toUpperCase() })).status, 200);
  const third = ask(); await third.post('/api/auth/login', { email, password: 'secret-123' });
  assert.equal((await third.post('/api/auth/login/code', { code: codes[3] })).status, 400, 'recovery codes work once too');
  assert.equal((await ask().post('/api/auth/login/code', { code: codes[4] })).status, 401, 'not without the password first');
  assert.equal((await change({ action: 'off', password: 'secret-123', code: '111111' })).status, 400);
  assert.equal((await change({ action: 'off', password: 'secret-123', code: codes[5] })).status, 200);
  assert.equal((await ask().post('/api/auth/login', { email, password: 'secret-123' })).data.role, 'patient');
});
test('guessing two-step codes is slowed down', async () => {
  const { who, email } = await signUp(), { secret } = (await who.post('/api/me/two-step', { action: 'start', password: 'secret-123' })).data;
  await who.post('/api/me/two-step', { action: 'confirm', code: codeAt(secret, Math.floor(Date.now() / 30_000)) });
  const guess = new Client(), tries: number[] = []; await guess.post('/api/auth/login', { email, password: 'secret-123' });
  for (let i = 0; i < 9; i++) tries.push((await guess.post('/api/auth/login/code', { code: 'aaaaa-aaaaa' })).status);
  assert.deepEqual([tries[0], tries[8]], [400, 429]);
});

test('family members have their own records, and their guardian books for them', async () => {
  const lola = (await ligaya.post('/api/family', { first: 'Test', last: 'Lola', relation: 'parent', birthday: '1950-01-01', gender: 'female', allergies: ['Sulfa'], guardian: id.ramil, role: 'admin' })).data;
  assert.deepEqual([lola.relation, lola.allergies], ['parent', ['Sulfa']]);
  const row = await rows('users').findOne({ _id: oid(lola.id) });
  assert.deepEqual([String(row!.guardian), row!.role], [id.ligaya, 'patient']);
  assert.equal((await nobody.post('/api/auth/login', { email: row!.email, password: 'x' })).status, 401);
  assert.equal((await ligaya.patch(`/api/family/${lola.id}`, { weight: 50, guardian: id.ramil })).data.weight, 50);
  assert.equal((await ligaya.patch(`/api/family/${id.ramil}`, { weight: 50 })).status, 404, 'another patient is not family');
  const free = (await ligaya.get(`/api/doctors/${id.marasigan}/slots`)).data.findLast((d: Json) => d.times.length);
  const visit = (await ligaya.post('/api/appointments', { doctorId: id.marasigan, date: free.date, startTime: free.times[0], type: 'video', reason: 'Rash', for: lola.id })).data;
  assert.deepEqual([visit.patient.last, visit.own], ['Lola', false]);
  assert.equal((await marasigan.get(`/api/patients/${lola.id}`)).status, 200);
  assert.equal((await magbanua.get(`/api/patients/${lola.id}`)).status, 404);
  assert.ok((await ligaya.get('/api/records')).data.notes.every((n: Json) => n.diagnosis !== 'Common cold.'), 'records are not mixed');
  assert.ok((await ligaya.get(`/api/records?for=${id.bituin}`)).data.notes.some((n: Json) => n.diagnosis === 'Common cold.'));
  assert.equal((await ligaya.del(`/api/family/${lola.id}`, { password: 'wrong' })).status, 400);
  assert.equal((await ligaya.del(`/api/family/${lola.id}`, { password: PASSWORD })).status, 200);
  assert.deepEqual([await rows('users').countDocuments({ _id: oid(lola.id) }), await rows('appointments').countDocuments({ patient: oid(lola.id) })], [0, 0]);
});
test('marking doses, stopping a medicine and asking for a refill', async () => {
  const path = `/api/medicines/${id.medicine}`, now = async () => (await ligaya.get('/api/medicines')).data.find((m: Json) => m.id === id.medicine);
  await Promise.all([ligaya.post(`${path}/doses`, { part: 'evening' }), ligaya.post(`${path}/doses`, { part: 'evening' })]);
  assert.deepEqual((await now()).today, ['evening'], 'a double tap is one dose');
  assert.deepEqual(await statuses([ligaya.post(`${path}/doses`, { part: 'noon' }), ligaya.post(`${path}/doses`, { part: 'evening', date: '2020-01-01' }), ligaya.patch(path, { parts: ['dawn'] })]), [400, 400, 400]);
  await ligaya.post(`${path}/doses`, { part: 'evening', taken: false });
  assert.deepEqual((await now()).today, []);
  await ligaya.patch(path, { stopped: true }); assert.equal((await now()).running, false);
  await ligaya.patch(path, { stopped: false }); assert.equal((await now()).running, true);
  assert.deepEqual(await statuses([ligaya.post(`${path}/refill`, { note: 'Please' })]), [200]);
  assert.equal((await ligaya.post(`${path}/refill`, {})).status, 409, 'already asked');
  const asked = (await marasigan.get('/api/refills')).data[0];
  assert.equal((await marasigan.patch(`/api/refills/${asked.id}`, { action: 'decline' })).status, 400, 'a reason is needed');
  assert.equal((await marasigan.patch(`/api/refills/${asked.id}`, { action: 'decline', answer: 'Let me see it first.' })).status, 200);
  assert.deepEqual([(await now()).refill.status, (await now()).refill.answer], ['declined', 'Let me see it first.']);
  const twice = await statuses([magbanua.patch(`/api/refills/${id.refill}`, { action: 'approve', duration: '30 days' }), magbanua.patch(`/api/refills/${id.refill}`, { action: 'approve', duration: '30 days' })]);
  assert.deepEqual(twice.sort(), [200, 409], 'one new prescription');
  assert.equal((await ramil.get('/api/medicines')).data.filter((m: Json) => m.name === 'Amlodipine' && m.running).length, 1);
});
test('a medicine that matches a listed allergy needs a second look', async () => {
  const medicines = [{ name: 'Penicillin V', dosage: '500 mg', frequency: 'Once a day', duration: '5 days' }], body = { patientId: id.ligaya, medicines };
  const stopped = await magbanua.post('/api/prescriptions', body);
  assert.equal(stopped.status, 409); assert.match(JSON.stringify(stopped.data), /Penicillin/);
  assert.equal((await magbanua.post('/api/prescriptions', { ...body, allergyChecked: 'yes' })).status, 409);
  assert.equal((await magbanua.post('/api/prescriptions', { ...body, allergyChecked: true })).status, 200);
});
test('documents: the real type is checked, and doctors open only what is shared', async () => {
  const made = await ligaya.upload('/api/documents', PDF, '../x-ray\u0000.pdf', { name: '' });
  assert.equal(made.status, 200); const path = `/api/documents/${made.data.id}`;
  const fake = Buffer.from('<html><script>alert(1)</script></html>');
  assert.deepEqual(await statuses([ligaya.upload('/api/documents', fake, 'photo.png'), ligaya.upload('/api/documents', new Uint8Array(), 'a.pdf'), ligaya.upload('/api/documents', Buffer.concat([PDF, Buffer.alloc(4.1 * 1024 * 1024)]), 'big.pdf'), ligaya.upload('/api/documents', PDF, 'a.pdf', { for: id.ramil }), magbanua.upload('/api/documents', PDF, 'a.pdf'), malaya.upload('/api/documents', PDF, 'a.pdf'), admin.upload('/api/documents', PDF, 'a.pdf')]), [415, 400, 413, 404, 403, 403, 403]);
  const item = (await ligaya.get('/api/documents')).data.documents.find((f: Json) => f.id === made.data.id);
  assert.ok(!/[\\/\u0000]/.test(item.name), item.name);
  const opened = await ligaya.raw('GET', path);
  assert.deepEqual([opened.headers.get('content-type'), opened.headers.get('x-content-type-options')], ['application/pdf', 'nosniff']);
  assert.match(opened.headers.get('content-security-policy')!, /^default-src 'none'/);
  assert.match(opened.headers.get('cache-control')!, /no-store/);
  assert.ok(Buffer.from(await opened.arrayBuffer()).equals(PDF));
  assert.equal((await magbanua.get(path)).status, 404, 'not shared yet');
  assert.equal((await ligaya.patch(path, { share: id.dimasupil })).status, 403, 'no visit with this doctor');
  assert.equal((await ligaya.patch(path, { share: id.magbanua })).status, 200);
  assert.deepEqual(await statuses([magbanua.get(path), marasigan.get(path)]), [200, 404]);
  assert.ok((await magbanua.get(`/api/patients/${id.ligaya}`)).data.documents.some((f: Json) => f.id === made.data.id));
  assert.equal((await ligaya.patch(path, { unshare: id.magbanua })).status, 200);
  assert.equal((await magbanua.get(path)).status, 404);
  const file = (await rows('patientfileitems').findOne({ _id: oid(made.data.id) }))!.file;
  assert.equal((await ligaya.del(path)).status, 200);
  assert.deepEqual([(await ligaya.get(path)).status, await rows('files.chunks').countDocuments({ files_id: file })], [404, 0], 'the bytes are gone too');
});
test('files in a visit’s chat reach the two people in it', async () => {
  const path = `/api/consultations/${id.live}/files`;
  assert.deepEqual(await statuses([ligaya.upload(path, PDF, 'a.pdf'), marasigan.upload(path, PDF, 'a.pdf'), malaya.upload(path, PDF, 'a.pdf'), admin.upload(path, PDF, 'a.pdf'), ligaya.upload(`/api/consultations/${id.next}/files`, PDF, 'a.pdf')]), [404, 404, 403, 403, 409]);
  assert.equal((await belinda.upload(path, PDF, 'Cough diary.pdf')).status, 200);
  const last = (await magbanua.get(`/api/consultations/${id.live}/messages`)).data.at(-1);
  assert.match(last.file.name, /Cough diary/);
  assert.deepEqual(await statuses([magbanua.get(`/api/documents/${last.file.id}`), belinda.get(`/api/documents/${last.file.id}`), marasigan.get(`/api/documents/${last.file.id}`), ramil.get(`/api/documents/${last.file.id}`)]), [200, 200, 404, 404]);
});

test('reminders need the secret, and calling twice sends nothing twice', async () => {
  const call = (secret: string) => nobody.call('POST', '/api/reminders', {}, { Authorization: `Bearer ${secret}` }), good = process.env.CRON_SECRET!;
  assert.deepEqual(await statuses([call('wrong'), call(''), nobody.get('/api/reminders'), ligaya.get('/api/reminders'), admin.get('/api/reminders')]), [404, 404, 404, 404, 404]);
  // A visit in 50 minutes, booked long ago, and an evening dose due now
  const start = manila(50);
  await rows('appointments').updateOne({ _id: oid(id.next) }, { $set: { scheduledDate: new Date(`${start.slice(0, 10)}T00:00:00+08:00`), startTime: start.slice(11, 16), timeSetAt: new Date(Date.now() - 9e8) } });
  await rows('users').updateOne({ _id: oid(id.ligaya) }, { $set: { 'prefs.doseTimes.evening': manila(0).slice(11, 16) } });
  assert.deepEqual(await statuses([call(good), call(good)]), [200, 200]);
  assert.equal((await call(good)).data.visits, 0);
  const mine = await rows('notifications').find({ user: oid(id.ligaya) }).toArray();
  assert.equal(mine.filter((n) => n.kind === 'reminders' && n.key?.includes(id.next)).length, 1, 'only the closest reminder');
  assert.equal(mine.filter((n) => n.kind === 'medicines').length, 1);
  assert.match(mine.find((n) => n.kind === 'medicines')!.message, /Cetirizine/);
  assert.ok(await mailTo('ligaya@linkod.example', /Visit /), 'by email too, as chosen');
  assert.equal(await rows('notifications').countDocuments({ key: { $regex: `visit\\|${id.next}\\|${id.magbanua}` } }), 1, 'the doctor is reminded as well');
  assert.ok(await rows('notifications').countDocuments({ key: { $regex: '^license\\|' } }) > 0, 'and told about a license that runs out');
  await rows('users').updateOne({ _id: oid(id.ligaya) }, { $set: { 'prefs.remind': [] } });
  await rows('notifications').deleteMany({ key: { $regex: `visit\\|${id.next}\\|${id.ligaya}` } });
  await call(good);
  assert.equal(await rows('notifications').countDocuments({ key: { $regex: `visit\\|${id.next}\\|${id.ligaya}` } }), 0, 'turned off means off');
});
test('notification choices are followed', async () => {
  const count = async () => ({ app: ((await rows('notifications').find({ user: oid(id.magbanua), kind: 'visits', isRead: false }).toArray()).length) });
  await magbanua.patch('/api/me/settings', { notify: { visits: { app: false, email: false } } });
  const before = await count(), free = (await belinda.get(`/api/doctors/${id.magbanua}/slots`)).data.findLast((d: Json) => d.times.length);
  const visit = (await belinda.post('/api/appointments', { doctorId: id.magbanua, date: free.date, startTime: free.times[0], type: 'video', reason: 'Cough' })).data;
  assert.deepEqual(await count(), before);
  await magbanua.patch('/api/me/settings', { notify: { visits: { app: true } } });
  await belinda.patch(`/api/appointments/${visit.id}`, { action: 'cancel' });
  assert.equal((await count()).app, before.app + 1);
});
test('the waitlist opens once when someone cancels', async () => {
  const wait = (await ligaya.get('/api/waitlist')).data[0], ask = { doctorId: id.dimasupil, date: wait.date };
  assert.equal((await belinda.post('/api/waitlist', { doctorId: id.magbanua, date: (await belinda.get(`/api/doctors/${id.magbanua}/slots`)).data.find((d: Json) => d.times.length).date })).status, 409, 'that day still has times');
  assert.equal((await ligaya.post('/api/waitlist', { ...ask, for: id.bituin })).status, 200);
  const booked = (await ramil.get('/api/appointments')).data.find((v: Json) => v.date === wait.date && v.doctor.id === id.dimasupil);
  assert.equal((await ramil.patch(`/api/appointments/${booked.id}`, { action: 'cancel' })).status, 200);
  await new Promise((done) => setTimeout(done, 400));
  const told = await rows('notifications').find({ user: oid(id.ligaya), kind: 'openings' }).toArray();
  assert.equal(told.length, 2, 'once for her and once for her child');
  assert.ok((await ligaya.get('/api/waitlist')).data.every((w: Json) => w.open));
  await nobody.call('POST', '/api/reminders', {}, { Authorization: `Bearer ${process.env.CRON_SECRET}` });
  assert.equal(await rows('notifications').countDocuments({ user: oid(id.ligaya), kind: 'openings' }), 2);
  assert.equal((await ligaya.del(`/api/waitlist/${wait.id}`)).status, 200);
});
test('a referral stays with the patient until they book', async () => {
  assert.equal((await magbanua.post('/api/referrals', { patientId: id.ramil, doctorId: id.magbanua, reason: 'x' })).status, 400);
  assert.equal((await magbanua.post('/api/referrals', { patientId: id.ramil, doctorId: id.marasigan, reason: 'A patch that will not heal' })).status, 200);
  assert.equal((await magbanua.post('/api/referrals', { patientId: id.ramil, doctorId: id.marasigan, reason: 'again' })).status, 409);
  const told = await rows('notifications').findOne({ user: oid(id.marasigan), title: /referred/ });
  assert.ok(told && !/Ramil|Tagumpay|patch/.test(told.message), 'the other doctor doesn’t learn who');
  const free = (await ramil.get(`/api/doctors/${id.marasigan}/slots`)).data.findLast((d: Json) => d.times.length);
  await ramil.post('/api/appointments', { doctorId: id.marasigan, date: free.date, startTime: free.times.at(-1), type: 'video', reason: 'Referred' });
  assert.match((await marasigan.get(`/api/patients/${id.ramil}`)).data.referredBy.reason, /will not heal/);
  assert.equal((await ligaya.del(`/api/referrals/${id.referral}`)).status, 200);
});
test('profiles, saved doctors, comments, calendar and printing', async () => {
  const profile = (await ligaya.get(`/api/doctors/${id.magbanua}`)).data, text = JSON.stringify(profile);
  assert.ok(text.includes('answered all my questions') && !/password|email|phone|SAMPLE-/.test(text));
  assert.ok(text.includes('Junjun B.') && !text.includes('Bulaklak'), 'a first name and an initial, and only if allowed');
  assert.ok(!/Belinda|Maralit/.test(text));
  await ramil.put(`/api/doctors/${id.magbanua}/save`); await ramil.put(`/api/doctors/${id.magbanua}/save`);
  assert.equal((await rows('users').findOne({ _id: oid(id.ramil) }))!.savedDoctors.length, 1);
  await ramil.del(`/api/doctors/${id.magbanua}/save`);
  const file = await ligaya.raw('GET', `/api/appointments/${id.next}/calendar`), ics = await file.text();
  assert.match(file.headers.get('content-type')!, /text\/calendar/);
  assert.ok(ics.includes('BEGIN:VEVENT') && !ics.includes('headache'), 'the reason stays out of the calendar');
  assert.equal((await ligaya.get(`/api/prescriptions/${id.prescription}`)).data.patient.last, 'Manalastas');
});
test('admins see license dates, and an expired license closes booking', async () => {
  const doctor = (await admin.get('/api/admin/doctors')).data.find((d: Json) => d.last === 'Dimasupil'), path = `/api/admin/doctors/${doctor.id}`;
  for (const who of [ligaya, magbanua, malaya]) assert.equal((await who.patch(path, { action: 'expiry', expires: '2030-01-01' })).status, 403);
  assert.equal((await dimasupil.patch('/api/me', { expires: '2028-01-01' })).status, 409, 'an approved doctor can’t set it');
  assert.equal((await dimasupil.patch('/api/me', { licenseExpires: '2028-01-01' })).data.expires, null);
  await rows('users').updateOne({ _id: oid(doctor.id) }, { $set: { licenseExpires: '2020-01-01' } });
  assert.ok(!(await ligaya.get('/api/doctors')).data.doctors.some((d: Json) => d.id === doctor.id));
  assert.equal((await ligaya.get(`/api/doctors/${doctor.id}`)).status, 404);
  assert.ok(!/allerg|diagnos|Ligaya|Manalastas/.test(JSON.stringify((await admin.get('/api/admin/doctors')).data)), 'nothing about patients');
});
test('the download holds your data and only yours', async () => {
  assert.equal((await ligaya.post('/api/me/download', { password: 'wrong' })).status, 400);
  assert.equal((await admin.post('/api/me/download', { password: 'x' })).status, 403);
  const file = await ligaya.raw('POST', '/api/me/download', JSON.stringify({ password: PASSWORD })), text = Buffer.from(await file.arrayBuffer()).toString('latin1');
  assert.equal(file.headers.get('content-type'), 'application/zip');
  assert.ok(text.includes('Mild eczema flare') && text.includes('Common cold') && text.includes('Vaccination card') && !/Tagumpay|\$2[aby]\$|twoStep/.test(text));
  const doctors = await (await magbanua.raw('POST', '/api/me/download', JSON.stringify({ password: PASSWORD }))).text();
  assert.ok(doctors.includes('Yearly checkup') && !/Ligaya|Tagumpay|Skips the evening walk/.test(doctors), 'a doctor’s file has nothing about patients');
});
test('accounts from before these features still work, and closing one removes everything', async () => {
  const { who, email } = await signUp(), row = (await rows('users').findOne({ email }))!;
  await rows('users').updateOne({ _id: row._id }, { $unset: { prefs: 1, savedDoctors: 1, guardian: 1, emailConfirmedAt: 1, allergies: 1, medicalHistory: 1 } });
  await rows('users').updateOne({ _id: oid(id.marasigan) }, { $unset: { prefs: 1, languages: 1, fee: 1, offers: 1, buffer: 1, pause: 1, licenseExpires: 1 } });
  for (const path of ['/api/me', '/api/records', '/api/medicines', '/api/documents', '/api/activity', '/api/family', '/api/waitlist', '/api/referrals', '/api/doctors', `/api/doctors/${id.marasigan}`]) assert.equal((await who.get(path)).status, 200, path);
  const old = (await who.get(`/api/doctors/${id.marasigan}`)).data; assert.match(JSON.stringify(old), /"fee":null/);
  const child = (await who.post('/api/family', { first: 'Kid', last: 'Person', relation: 'child', birthday: '2020-01-01', gender: 'male' })).data;
  await who.upload('/api/documents', PDF, 'a.pdf', { for: child.id });
  const file = (await rows('patientfileitems').findOne({ patient: oid(child.id) }))!.file;
  assert.equal((await who.del('/api/me', { password: 'secret-123' })).status, 200);
  assert.deepEqual([await rows('users').countDocuments({ _id: { $in: [row._id, oid(child.id)] } }), await rows('patientfileitems').countDocuments({ patient: oid(child.id) }), await rows('files.files').countDocuments({ _id: file }), await rows('sessions').countDocuments({ user: row._id })], [0, 0, 0, 0]);
});
