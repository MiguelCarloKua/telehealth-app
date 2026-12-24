// Runs against a started app with the sample accounts loaded. See "Tests" in README.md.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test, { before } from 'node:test';
import mongoose from 'mongoose';
import { Client, PASSWORD, reseed, type Json } from './client.ts';

const nobody = new Client(), ligaya = new Client(), ramil = new Client(), belinda = new Client(), magbanua = new Client(), marasigan = new Client(), malaya = new Client(), admin = new Client();
let doctorId = '', skinDoctor = '', nextVisit = '', liveVisit = '', ligayaId = '';
const freeSlot = async (who: Client, skip = 0) => {
  const days = (await who.get(`/api/doctors/${doctorId}/slots`)).data as { date: string; times: string[] }[];
  const all = days.slice(2).flatMap((day) => day.times.map((startTime) => ({ date: day.date, startTime })));
  return all[skip];
};

before(async () => {
  await reseed();
  for (const [client, name] of [[ligaya, 'ligaya'], [ramil, 'ramil'], [belinda, 'belinda'], [magbanua, 'magbanua'], [marasigan, 'marasigan'], [malaya, 'malaya']] as const)
    assert.equal((await client.post('/api/auth/login', { email: `${name}@linkod.example`, password: PASSWORD })).status, 200, name);
  const made = execFileSync(process.execPath, ['scripts/admin.mjs', 'admin@linkod.example', 'Test', 'Admin'], { encoding: 'utf8' });
  assert.equal((await admin.post('/api/auth/login', { email: 'admin@linkod.example', password: made.match(/Password: (\S+)/)![1] })).data.role, 'admin');
  const doctors = (await ligaya.get('/api/doctors')).data.doctors as Json[];
  doctorId = doctors.find((d) => d.last === 'Magbanua').id; skinDoctor = doctors.find((d) => d.last === 'Marasigan').id;
  nextVisit = (await ligaya.get('/api/appointments')).data.find((v: Json) => v.status === 'scheduled').id;
  liveVisit = (await belinda.get('/api/appointments')).data.find((v: Json) => v.status === 'in_progress').id;
  ligayaId = (await ligaya.get('/api/me')).data.id;
});

test('nothing private is readable without a login', async () => {
  for (const [method, path] of [['GET', '/api/me'], ['PATCH', '/api/me'], ['DELETE', '/api/me'], ['GET', '/api/appointments'], ['POST', '/api/appointments'], ['GET', `/api/appointments/${nextVisit}`], ['PATCH', `/api/appointments/${nextVisit}`],
    ['GET', '/api/records'], ['GET', '/api/patients'], ['GET', `/api/patients/${ligayaId}`], ['GET', '/api/doctors'], ['GET', `/api/doctors/${doctorId}/slots`], ['POST', '/api/clinical-notes'], ['POST', '/api/prescriptions'], ['POST', '/api/ratings'],
    ['GET', `/api/consultations/${liveVisit}/messages`], ['POST', `/api/consultations/${liveVisit}/messages`], ['PATCH', '/api/notifications'], ['PATCH', `/api/notifications/${nextVisit}`], ['GET', '/api/notifications/stream'], ['GET', '/api/ai/conversations'], ['GET', `/api/ai/conversations/${nextVisit}`], ['POST', '/api/ai/recommend'], ['GET', '/api/admin/doctors'], ['PATCH', `/api/admin/doctors/${doctorId}`],
    ['PATCH', '/api/me/settings'], ['GET', '/api/me/devices'], ['DELETE', '/api/me/devices'], ['DELETE', `/api/me/devices/${nextVisit}`], ['POST', '/api/me/two-step'], ['POST', '/api/me/email'], ['POST', '/api/me/download'],
    ['GET', '/api/family'], ['POST', '/api/family'], ['PATCH', `/api/family/${ligayaId}`], ['DELETE', `/api/family/${ligayaId}`], ['GET', '/api/medicines'], ['PATCH', `/api/medicines/${nextVisit}`], ['POST', `/api/medicines/${nextVisit}/doses`], ['POST', `/api/medicines/${nextVisit}/refill`],
    ['GET', '/api/refills'], ['PATCH', `/api/refills/${nextVisit}`], ['GET', '/api/documents'], ['POST', '/api/documents'], ['GET', `/api/documents/${nextVisit}`], ['PATCH', `/api/documents/${nextVisit}`], ['DELETE', `/api/documents/${nextVisit}`], ['GET', '/api/activity'],
    ['GET', '/api/waitlist'], ['POST', '/api/waitlist'], ['DELETE', `/api/waitlist/${nextVisit}`], ['GET', '/api/templates'], ['POST', '/api/templates'], ['PATCH', `/api/templates/${nextVisit}`], ['DELETE', `/api/templates/${nextVisit}`], ['GET', '/api/referrals'], ['POST', '/api/referrals'], ['DELETE', `/api/referrals/${nextVisit}`],
    ['GET', `/api/patients/${ligayaId}/private-note`], ['PUT', `/api/patients/${ligayaId}/private-note`], ['GET', `/api/doctors/${doctorId}`], ['PUT', `/api/doctors/${doctorId}/save`], ['DELETE', `/api/doctors/${doctorId}/save`], ['GET', `/api/appointments/${nextVisit}/calendar`], ['POST', `/api/consultations/${liveVisit}/files`], ['GET', `/api/prescriptions/${nextVisit}`]])
    assert.equal((await nobody.call(method, path, method === 'GET' ? undefined : {})).status, 401, `${method} ${path}`);
  assert.equal((await nobody.post('/api/seed')).status, 404);
  const forged = new Client(); forged.cookie = `userId=${ligayaId}; userRole=patient; linkod_session=${ligayaId}.guess`;
  assert.equal((await forged.get('/api/me')).status, 401);
});
test('patients see only their own visits and records', async () => {
  assert.ok((await ramil.get('/api/appointments')).data.every((v: Json) => v.patient.last === 'Tagumpay'));
  assert.equal((await ramil.get(`/api/appointments/${nextVisit}`)).status, 404);
  assert.equal((await ramil.patch(`/api/appointments/${nextVisit}`, { action: 'cancel' })).status, 404);
  assert.equal((await ramil.get(`/api/consultations/${liveVisit}/messages`)).status, 404);
  assert.equal((await ramil.post(`/api/consultations/${liveVisit}/messages`, { message: 'hi' })).status, 404);
  assert.equal((await ramil.get(`/api/patients/${ligayaId}`)).status, 403);
  assert.equal((await ramil.post('/api/prescriptions', { patientId: ligayaId, medicines: [] })).status, 403);
  assert.ok((await ligaya.get('/api/records')).data.notes.every((n: Json) => n.doctor.last === 'Marasigan'));
});
test('doctors open only their own patients', async () => {
  const mine = (await magbanua.get('/api/patients')).data as Json[];
  assert.ok(mine.some((p) => p.id === ligayaId));
  const belindaId = mine.find((p) => p.last === 'Maralit').id;
  assert.equal((await magbanua.get(`/api/patients/${belindaId}`)).status, 200);
  assert.equal((await marasigan.get(`/api/patients/${mine.find((p) => p.last === 'Tagumpay').id}`)).status, 404);
  assert.equal((await marasigan.patch(`/api/appointments/${liveVisit}`, { action: 'finish' })).status, 404);
  const file = JSON.stringify((await magbanua.get(`/api/patients/${ligayaId}`)).data);
  assert.ok(!/password|sessionToken|\$2[aby]\$/.test(file));
});
test('an account cannot give itself a new role, and queries cannot be injected', async () => {
  const me = (await ramil.patch('/api/me', { role: 'doctor', email: 'x@y.zz', first: 'Zed', weight: 79 })).data;
  assert.deepEqual([me.role, me.email, me.first, me.weight], ['patient', 'ramil@linkod.example', 'Ramil', 79]);
  assert.equal((await nobody.post('/api/auth/login', { email: { $gt: '' }, password: { $gt: '' } })).status, 400);
  assert.equal((await nobody.post('/api/auth/login', { email: 'ligaya@linkod.example', password: 'wrong' })).status, 401);
});
test('visits can only be booked at real free times', async () => {
  const slot = await freeSlot(ramil), base = { doctorId, type: 'video', reason: 'Fever' };
  assert.equal((await ramil.post('/api/appointments', { ...base, ...slot, startTime: '03:00' })).status, 409, 'outside hours');
  assert.equal((await ramil.post('/api/appointments', { ...base, date: '2020-01-06', startTime: '10:00' })).status, 409, 'in the past');
  assert.equal((await ramil.post('/api/appointments', { ...base, ...slot, reason: '' })).status, 400);
  assert.equal((await magbanua.post('/api/appointments', { ...base, ...slot })).status, 403);
  const booked = await ramil.post('/api/appointments', { ...base, ...slot, patient: ligayaId, status: 'completed' });
  assert.equal(booked.status, 200);
  assert.deepEqual([booked.data.patient.last, booked.data.status, booked.data.room], ['Tagumpay', 'scheduled', null]);
  assert.equal((await belinda.post('/api/appointments', { ...base, ...slot })).status, 409, 'taken');
});
test('two people pressing book at the same moment get one visit', async () => {
  const slot = await freeSlot(ligaya, 3), ask = { doctorId, type: 'video', reason: 'Race', ...slot };
  const results = await Promise.all([ligaya, ramil, belinda].map((who) => who.post('/api/appointments', ask)));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409, 409]);
});
test('cancel, undo, reschedule and the note for the doctor', async () => {
  const path = `/api/appointments/${nextVisit}`;
  assert.equal((await ligaya.patch(path, { action: 'note', note: 'I took paracetamol.' })).data.note, 'I took paracetamol.');
  assert.equal((await magbanua.get(path)).data.visit.note, 'I took paracetamol.');
  assert.equal((await magbanua.patch(path, { action: 'start' })).status, 409, 'too early to start');
  assert.equal((await ligaya.patch(path, { action: 'start' })).status, 403);
  assert.equal((await ligaya.patch(path, { action: 'cancel' })).data.status, 'cancelled');
  assert.equal((await magbanua.patch(path, { action: 'restore' })).status, 409, 'only the person who cancelled can undo');
  assert.equal((await ligaya.patch(path, { action: 'restore' })).data.status, 'scheduled');
  const slot = await freeSlot(ligaya, 5);
  const moved = (await ligaya.patch(path, { action: 'reschedule', ...slot })).data;
  assert.deepEqual([moved.date, moved.startTime], [slot.date, slot.startTime]);
  assert.equal((await ligaya.patch(path, { action: 'complete' })).status, 400);
});
test('the call, the chat, the summary and one rating', async () => {
  const path = `/api/appointments/${liveVisit}`;
  assert.match((await belinda.get(path)).data.visit.room, /\/linkod-[0-9a-f-]{36}$/);
  assert.equal((await belinda.post(`/api/consultations/${liveVisit}/messages`, { message: 'Hello po', senderRole: 'doctor' })).status, 200);
  const last = (await belinda.get(`/api/consultations/${liveVisit}/messages`)).data.at(-1);
  assert.deepEqual([last.text, last.mine, last.name], ['Hello po', true, 'Belinda']);
  assert.equal((await belinda.post('/api/ratings', { visitId: liveVisit, stars: 5 })).status, 409, 'not finished');
  const summary = { complaint: 'Cough', findings: 'Dry cough', diagnosis: 'Viral cough', advice: 'Rest', followUp: '' };
  assert.equal((await magbanua.patch(path, { action: 'finish', summary: { ...summary, diagnosis: '' } })).status, 400);
  const medicines = [{ name: 'Honey', dosage: '1 spoon', frequency: 'At night', duration: '5 days' }];
  assert.equal((await magbanua.patch(path, { action: 'finish', summary, medicines })).data.status, 'completed');
  assert.equal((await magbanua.patch(path, { action: 'summary', summary })).status, 409);
  const seen = (await belinda.get(path)).data;
  assert.deepEqual([seen.note.diagnosis, seen.prescriptions[0].medicines[0].name, seen.visit.room], ['Viral cough', 'Honey', null]);
  assert.equal((await belinda.post('/api/ratings', { visitId: liveVisit, stars: 4 })).status, 200);
  assert.equal((await belinda.post('/api/ratings', { visitId: liveVisit, stars: 1 })).status, 409);
  assert.equal((await belinda.post(`/api/consultations/${liveVisit}/messages`, { message: 'late' })).status, 409);
});
test('MedAI never offers a booking for an emergency', async () => {
  const { id, message } = (await ligaya.post('/api/ai/recommend', { message: 'My chest hurts and it’s hard to breathe' })).data;
  assert.deepEqual([message.kind, message.doctor], ['urgent', null]);
  assert.equal((await ramil.get(`/api/ai/conversations/${id}`)).status, 404);
  assert.equal((await ramil.post('/api/ai/recommend', { message: 'hi', conversationId: id })).status, 404);
  assert.equal((await ligaya.post('/api/ai/recommend', { message: 'I want to die' })).data.message.kind, 'crisis');
});
test('MedAI suggests a real doctor with a real free time', async () => {
  const { message } = (await ligaya.post('/api/ai/recommend', { message: 'Persistent headache and slight fever' })).data;
  assert.equal(message.kind, 'match');
  assert.ok(message.doctor.next && message.doctor.km !== null);
  assert.ok(message.matched.every((tag: string) => message.doctor.treats.includes(tag)));
});
test('changing time off closes those days, and only valid hours are saved', async () => {
  const free = (await ligaya.get(`/api/doctors/${skinDoctor}/slots`)).data.find((d: Json) => d.times.length);
  assert.equal((await marasigan.patch('/api/me', { blocked: [free.date] })).status, 200);
  assert.deepEqual((await ligaya.get(`/api/doctors/${skinDoctor}/slots`)).data.find((d: Json) => d.date === free.date).times, []);
  assert.equal((await marasigan.patch('/api/me', { blocked: [] })).status, 200);
  assert.equal((await marasigan.patch('/api/me', { hours: [{ dayOfWeek: 'Monday', startTime: '17:00', endTime: '09:00' }] })).status, 400);
});
test('sign up, change password and delete the account', async () => {
  const someone = new Client(), stamp = String(Date.now()).slice(-8);
  const form = { role: 'patient', first: 'Test', last: 'Person', email: `t${stamp}@linkod.example`, phone: `+639${stamp}`, password: 'secret-123', birthday: '1990-01-01', gender: 'other' };
  assert.equal((await someone.post('/api/auth/register', { ...form, password: 'short' })).status, 400);
  assert.equal((await someone.post('/api/auth/register', form)).status, 200);
  assert.equal((await new Client().post('/api/auth/register', form)).status, 409);
  const old = new Client(); old.cookie = someone.cookie;
  assert.equal((await someone.patch('/api/me', { password: 'nope', newPassword: 'secret-456' })).status, 400);
  assert.equal((await someone.patch('/api/me', { password: 'secret-123', newPassword: 'secret-456' })).status, 200);
  assert.equal((await old.get('/api/me')).status, 401, 'other devices are logged out');
  assert.equal((await someone.call('DELETE', '/api/me', { password: 'secret-123' })).status, 400);
  assert.equal((await someone.call('DELETE', '/api/me', { password: 'secret-456' })).status, 200);
  assert.equal((await someone.get('/api/me')).status, 401);
});
test('logging out ends the session on the server too', async () => {
  const copy = new Client(); copy.cookie = ramil.cookie;
  assert.equal((await ramil.post('/api/auth/logout')).status, 200);
  assert.equal((await copy.get('/api/me')).status, 401);
});
test('guessing a password is slowed down', async () => {
  const email = `ghost${Date.now()}@linkod.example`;
  const guess = () => new Client().call('POST', '/api/auth/login', { email, password: 'x' }, { 'x-forwarded-for': `10.0.0.${Date.now() % 250}` });
  const ip = `10.1.${Date.now() % 250}.1`, statuses: number[] = [];
  for (let i = 0; i < 9; i++) statuses.push((await new Client().call('POST', '/api/auth/login', { email, password: 'x' }, { 'x-forwarded-for': ip })).status);
  assert.deepEqual([statuses[0], statuses[8]], [401, 429]);
  assert.equal((await guess()).status, 401);
});
test('MedAI and password checks have a limit', async () => {
  const doctor = new Client(), tag = String(Date.now()).slice(-8);
  assert.equal((await doctor.post('/api/auth/register', { role: 'patient', first: 'Limit', last: 'Test', email: `limit${tag}@linkod.example`, phone: `+6388${tag}`, password: 'secret-123', birthday: '1990-01-01', gender: 'other' })).status, 200);
  const asked = await Promise.all(Array.from({ length: 33 }, () => doctor.post('/api/ai/recommend', { message: 'fever' })));
  assert.equal(asked.filter(({ status }) => status === 429).length, 3);
  assert.equal((await doctor.post('/api/ai/recommend', { message: 'I have chest pain' })).data.message.kind, 'urgent');
  const tries = []; for (let i = 0; i < 9; i++) tries.push((await doctor.call('DELETE', '/api/me', { password: 'wrong' })).status);
  assert.deepEqual([tries[0], tries[8]], [400, 429]);
});

const applicant = async (last: string) => ((await admin.get('/api/admin/doctors')).data as Json[]).find((d) => d.last === last);
const seenOf = ({ first, last, specialty, license, expires }: Json) => ({ first, last, specialty, license, expires });
test('only an admin can approve, and nobody can sign up as one', async () => {
  const { id, ...details } = await applicant('Malaya');
  for (const who of [ligaya, magbanua, malaya]) {
    assert.equal((await who.get('/api/admin/doctors')).status, 403);
    assert.equal((await who.patch(`/api/admin/doctors/${id}`, { action: 'approve', seen: seenOf(details) })).status, 403);
  }
  assert.equal((await new Client().post('/api/auth/register', { role: 'admin', first: 'A', last: 'B', email: 'fake-admin@linkod.example', phone: '+639000000001', password: 'secret-123' })).status, 400);
  assert.ok(!/password|sessionToken|\$2[aby]\$/.test(JSON.stringify(details)));
  for (const path of ['/api/patients', `/api/patients/${ligayaId}`, '/api/appointments', `/api/appointments/${nextVisit}`, '/api/records', '/api/doctors', `/api/consultations/${liveVisit}/messages`]) assert.equal((await admin.get(path)).status, 403, `admins can't read ${path}`);
  assert.equal((await admin.call('DELETE', '/api/me', { password: 'x' })).status, 403);
});
test('a doctor who is waiting is hidden from patients and sees none', async () => {
  const { id } = await applicant('Malaya');
  const blocked = async () => {
    for (const path of ['/api/patients', `/api/patients/${ligayaId}`, '/api/appointments', `/api/appointments/${nextVisit}`, '/api/doctors', `/api/consultations/${liveVisit}/messages`]) assert.equal((await malaya.get(path)).status, 403, path);
    assert.equal((await malaya.post('/api/prescriptions', { patientId: ligayaId, medicines: [] })).status, 403);
    assert.equal((await malaya.post('/api/clinical-notes', {})).status, 403);
    assert.ok(!(await ligaya.get('/api/doctors')).data.doctors.some((d: Json) => d.id === id));
    assert.equal((await ligaya.get(`/api/doctors/${id}/slots`)).status, 404);
    const slot = await freeSlot(ligaya, 8);
    assert.equal((await ligaya.post('/api/appointments', { doctorId: id, type: 'video', reason: 'Cough', ...slot })).status, 404);
  };
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((dayOfWeek) => ({ dayOfWeek, startTime: '09:00', endTime: '17:00' }));
  const me = (await malaya.patch('/api/me', { hours: days, approval: 'approved', approvalNote: 'x', role: 'admin' })).data;
  assert.deepEqual([me.approval, me.approvalNote, me.role, me.hours.length], ['waiting', '', 'doctor', 7]);
  await blocked();
  // Accounts made before approvals existed have no approval at all
  await mongoose.connect(process.env.MONGODB_URI!);
  await mongoose.connection.collection('users').updateOne({ _id: new mongoose.Types.ObjectId(id as string) }, { $unset: { approval: 1 } });
  await mongoose.disconnect();
  await blocked();
  assert.equal((await applicant('Malaya')).approval, 'waiting');
});
test('approving covers exactly what was checked', async () => {
  const { id, ...before } = await applicant('Malaya'), path = `/api/admin/doctors/${id}`;
  assert.equal((await malaya.patch('/api/me', { license: 'other 77' })).data.license, 'OTHER77');
  assert.equal((await admin.patch(path, { action: 'approve', seen: seenOf(before) })).status, 409, 'edited since the admin looked');
  assert.equal((await admin.patch(path, { action: 'approve', seen: { ...seenOf(before), license: { $ne: '' } } })).status, 400);
  assert.equal((await admin.patch(path, { action: 'approve' })).status, 400);
  assert.equal((await malaya.patch('/api/me', { license: 'SAMPLE-1' })).status, 409, 'used by someone else');
  assert.equal((await admin.patch(path, { action: 'approve', seen: seenOf(await applicant('Malaya')) })).status, 200);
  assert.equal((await malaya.get('/api/patients')).status, 200);
  assert.ok((await ligaya.get('/api/doctors')).data.doctors.some((d: Json) => d.id === id));
  for (const change of [{ last: 'Magbanua' }, { first: 'Bayani' }, { license: 'NEW1' }, { expires: '2028-01-01' }, { specialty: 'Cardiology' }]) assert.equal((await malaya.patch('/api/me', change)).status, 409);
  assert.equal((await malaya.patch('/api/me', { bio: 'Lungs.', last: 'Malaya' })).status, 200, 'the rest can still change');
});
test('removing an approval cancels visits, frees the license, and can be asked again', async () => {
  const { id, license } = await applicant('Malaya'), path = `/api/admin/doctors/${id}`;
  const days = (await ligaya.get(`/api/doctors/${id}/slots`)).data as { date: string; times: string[] }[], day = days.findLast((d) => d.times.length)!;
  const visit = (await ligaya.post('/api/appointments', { doctorId: id, type: 'video', reason: 'Cough', date: day.date, startTime: day.times[0] })).data;
  assert.equal((await malaya.get(`/api/patients/${ligayaId}`)).status, 200);
  assert.equal((await admin.patch(path, { action: 'remove' })).status, 400, 'a reason is needed');
  assert.equal((await admin.patch(path, { action: 'decline', note: 'x' })).status, 409, 'already approved');
  assert.equal((await admin.patch(path, { action: 'remove', note: 'License expired.' })).status, 200);
  assert.equal((await malaya.get(`/api/patients/${ligayaId}`)).status, 403, 'the login they already have stops working for patients');
  assert.equal((await ligaya.get(`/api/appointments/${visit.id}`)).data.visit.status, 'cancelled');
  assert.equal((await ligaya.patch(`/api/appointments/${visit.id}`, { action: 'restore' })).status, 409);
  const me = (await malaya.get('/api/me')).data;
  assert.deepEqual([me.approval, me.approvalNote, me.license], ['declined', 'License expired.', '']);
  assert.equal((await malaya.patch('/api/me', { specialty: 'Cardiology' })).status, 400, 'the license is needed again');
  const stamp = String(Date.now()).slice(-8), owner = new Client();
  assert.equal((await owner.post('/api/auth/register', { role: 'doctor', first: 'Real', last: 'Owner', email: `o${stamp}@linkod.example`, phone: `+6377${stamp}`, password: 'secret-123', specialty: 'Pulmonology', license })).status, 200);
  assert.equal((await malaya.patch('/api/me', { license })).status, 409);
  assert.equal((await malaya.patch('/api/me', { license: `R${stamp}` })).data.approval, 'waiting');
});
