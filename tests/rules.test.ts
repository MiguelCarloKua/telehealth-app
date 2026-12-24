import assert from 'node:assert/strict';
import { crc32 } from 'node:zlib';
import test from 'node:test';
import { AREAS, findArea, kmBetween } from '../lib/areas.ts';
import { calendarFile } from '../lib/calendar.ts';
import { deviceName } from '../lib/device.ts';
import { fileKind } from '../lib/files.ts';
import { allergyMatches, partsFor } from '../lib/medicines.ts';
import { qrCode } from '../lib/qr.ts';
import { base32, codeAt, decrypt, encrypt, fromBase32, matchCode, newRecoveryCodes, plainRecovery } from '../lib/server/totp.ts';
import { zip } from '../lib/server/zip.ts';
import { settingsOf } from '../lib/settings.ts';
import { freeTimes, isFree, isFull, nextFree } from '../lib/slots.ts';
import { addDays, at, dayKey, isDayKey, relativeDay, startOfDay, timeText, weekday } from '../lib/time.ts';
import { alarm, mentioned, rankByWords } from '../lib/triage.ts';
import { courseProgress, visitState } from '../lib/visits.ts';

const now = at('2026-06-09', '08:10'); // a Tuesday
const hours = [{ dayOfWeek: 'Tuesday', startTime: '08:00', endTime: '10:00' }, { dayOfWeek: 'Wednesday', startTime: '09:00', endTime: '10:45' }];
const open = { hours, blocked: [], taken: [] };

test('days follow Philippine time, not the server clock', () => {
  assert.equal(dayKey('2026-06-09T16:30:00Z'), '2026-06-10');
  assert.equal(startOfDay('2026-06-10').toISOString(), '2026-06-09T16:00:00.000Z');
  assert.equal(weekday('2026-06-09'), 'Tuesday');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(relativeDay('2026-06-10', now), 'Tomorrow');
  assert.equal(timeText('00:30'), '12:30 AM');
  assert.equal(timeText('13:00'), '1:00 PM');
  assert.equal(isDayKey('2026-02-30'), false);
});
test('free times stay inside the doctor’s hours and in the future', () => {
  assert.deepEqual(freeTimes(open, '2026-06-09', now), ['08:30', '09:00', '09:30']);
  assert.deepEqual(freeTimes(open, '2026-06-10', now), ['09:00', '09:30', '10:00']);
  assert.deepEqual(freeTimes(open, '2026-06-11', now), [], 'a day off is never filled with default hours');
  assert.equal(isFree(open, { date: '2026-06-10', startTime: '03:00' }, now), false);
  assert.equal(isFree(open, { date: '2026-06-09', startTime: '08:00' }, now), false);
  assert.equal(isFree(open, { date: '2027-06-08', startTime: '09:00' }, now), false, 'too far ahead');
});
test('time off and booked times are not free', () => {
  assert.deepEqual(freeTimes({ ...open, blocked: ['2026-06-10'] }, '2026-06-10', now), []);
  assert.deepEqual(freeTimes({ ...open, blocked: ['2026-06-09T16:00:00.000Z'] }, '2026-06-10', now), [], 'old format');
  assert.deepEqual(freeTimes({ ...open, taken: [{ date: '2026-06-10', startTime: '09:15', endTime: '09:45' }] }, '2026-06-10', now), ['10:00']);
  assert.deepEqual(nextFree({ ...open, blocked: ['2026-06-09', '2026-06-10'] }, now), { date: '2026-06-16', startTime: '08:00' });
  assert.equal(nextFree({ hours: [], blocked: [], taken: [] }, now), null);
});
test('the visit card follows the clock', () => {
  const visit = { date: '2026-06-10', startTime: '10:00', endTime: '10:30', status: 'scheduled' as const };
  const state = (time: string, status: Parameters<typeof visitState>[0]['status'] = 'scheduled') => visitState({ ...visit, status }, at('2026-06-10', time));
  assert.equal(state('09:49'), 'upcoming');
  assert.equal(state('09:50'), 'waiting');
  assert.equal(state('10:05'), 'waiting', 'no join button until the doctor starts');
  assert.equal(state('10:30'), 'missed');
  assert.equal(state('10:05', 'in_progress'), 'live');
  assert.equal(state('10:40', 'in_progress'), 'live', 'a visit can run over');
  assert.equal(state('14:00', 'in_progress'), 'finished');
  assert.equal(state('09:00', 'cancelled'), 'cancelled');
});
test('emergencies are caught in English and Filipino', () => {
  for (const line of ['My chest hurts and it’s hard to breathe', 'I have a tight chest', 'I can’t breathe', 'pain in my chest', 'hirap akong huminga', 'Masakit ang dibdib ko', 'di ako makahinga',
    'my left side is numb', 'the cut won’t stop bleeding', 'I passed out', 'my throat is closing', 'It’s not better, chest pain since noon']) assert.equal(alarm(line), 'urgent', line);
  for (const line of ['I want to die', 'thinking about suicide', 'I keep cutting myself', 'gusto ko nang mamatay']) assert.equal(alarm(line), 'crisis', line);
});
test('ordinary symptoms are not emergencies', () => {
  for (const line of ['Persistent headache and slight fever', 'cough and no chest pain', 'itchy rash on my arm', 'my knee hurts when I run', 'sakit ng ulo', 'I cut my finger yesterday']) assert.equal(alarm(line), null, line);
});
test('word matching only claims what was said', () => {
  assert.deepEqual(mentioned('Persistent headaches and slight fever', ['fever', 'headache', 'flu']), ['fever', 'headache']);
  assert.deepEqual(mentioned('I feel fluffy', ['flu']), []);
  const doctors = [{ treats: ['fever'], specialty: 'Pediatrics', km: 1 }, { treats: ['fever', 'headache'], specialty: 'Family Medicine', km: 5 }, { treats: ['fever', 'headache'], specialty: 'Internal Medicine', km: 2 }];
  assert.equal(rankByWords('headache and fever', doctors)[0].doctor.km, 2);
  assert.equal(rankByWords('toothache', doctors).length, 0);
});
test('medicine progress is only shown when the length is clear', () => {
  assert.deepEqual(courseProgress('14 days', '2026-06-01', '2026-06-09'), { day: 9, total: 14, over: false });
  assert.equal(courseProgress('3 days', '2026-06-01', '2026-06-09')?.over, true);
  assert.equal(courseProgress('until finished', '2026-06-01', '2026-06-09'), null);
});
test('areas are unique and distances are sensible', () => {
  assert.equal(new Set(AREAS.map(({ name }) => name)).size, AREAS.length);
  const km = kmBetween(findArea('Grace Park')!, findArea('Diliman')!);
  assert.ok(km > 7 && km < 11, String(km));
});
test('rest between visits, a daily break and the license date all close times', () => {
  const day = '2026-06-10', long = { ...open, hours: [{ dayOfWeek: 'Wednesday', startTime: '09:00', endTime: '12:00' }] };
  assert.deepEqual(freeTimes({ ...long, buffer: 15 }, day, now), ['09:00', '09:45', '10:30', '11:15']);
  assert.deepEqual(freeTimes({ ...long, buffer: 15, taken: [{ date: day, startTime: '10:00', endTime: '10:30' }] }, day, now), ['09:00', '11:15'], 'visits booked before the rest was set still get it');
  assert.deepEqual(freeTimes({ ...long, pause: { startTime: '10:15', endTime: '11:00' } }, day, now), ['09:00', '09:30', '11:00', '11:30']);
  assert.deepEqual(freeTimes({ ...long, until: '2026-06-09' }, day, now), []);
  const booked = ['09:00', '09:30', '10:00'].map((startTime) => ({ date: day, startTime, endTime: '' }));
  assert.equal(isFull({ ...open, taken: booked }, day, now), true);
  assert.equal(isFull({ ...open, taken: booked.slice(1) }, day, now), false);
  assert.equal(isFull(open, '2026-06-11', now), false, 'a day off is not a full day');
});
test('accounts without settings, or with broken ones, start with sensible choices', () => {
  const fresh = settingsOf('patient', undefined);
  assert.deepEqual([fresh.remind, fresh.look.theme, fresh.privacy.ratingName, fresh.notify.visits], [[1440, 60], 'system', false, { app: true, email: false }]);
  const odd = settingsOf('patient', { remind: [5, 60, 'x'], look: { theme: '<script>' }, doseTimes: { morning: '25:00', noon: '11:30' }, notify: { security: { app: false, email: false }, reminders: { app: false } } });
  assert.deepEqual([odd.remind, odd.look.theme, odd.doseTimes.morning, odd.doseTimes.noon], [[60], 'system', '08:00', '11:30']);
  assert.deepEqual(odd.notify.security, { app: true, email: true }, 'security messages can’t be switched off');
  assert.equal(odd.notify.reminders!.app, true);
});
test('when to take a medicine is read from how the doctor wrote it', () => {
  assert.deepEqual(partsFor('Once a day'), ['morning']);
  assert.deepEqual(partsFor('Twice a day'), ['morning', 'evening']);
  assert.deepEqual(partsFor('Three times a day'), ['morning', 'noon', 'evening']);
  assert.deepEqual(partsFor('At night'), ['bedtime']);
  assert.deepEqual(partsFor('When needed'), []);
});
test('allergies are matched by whole words, and nothing more is claimed', () => {
  assert.deepEqual(allergyMatches('Penicillin V', ['penicillins', 'Shrimp']), ['penicillins']);
  assert.deepEqual(allergyMatches('Mefenamic acid', ['Acetylsalicylic acid']), [], 'a common word is not a match');
  assert.deepEqual(allergyMatches('Amoxicillin', ['Penicillin']), [], 'the screens say this is not known');
});
test('files are known by their bytes', () => {
  const bytes = (...start: number[]) => Uint8Array.from([...start, ...Array<number>(12).fill(0)]);
  assert.equal(fileKind(bytes(0x25, 0x50, 0x44, 0x46, 0x2d)), 'pdf');
  assert.equal(fileKind(bytes(0xff, 0xd8, 0xff)), 'jpeg');
  assert.equal(fileKind(new TextEncoder().encode('<svg onload="alert(1)">')), null);
  assert.equal(fileKind(new TextEncoder().encode('<html>%PDF-1.4 hidden')), null);
  assert.equal(fileKind(bytes(0x4d, 0x5a)), null);
});
test('authenticator codes follow the published examples', () => {
  const secret = base32(Buffer.from('12345678901234567890'));
  assert.equal(fromBase32(secret).toString(), '12345678901234567890');
  // RFC 6238, appendix B, last six digits
  for (const [seconds, code] of [[59, '287082'], [1111111109, '081804'], [1234567890, '005924'], [20000000000, '353130']] as const) assert.equal(codeAt(secret, Math.floor(seconds / 30)), code);
  assert.equal(matchCode(secret, '287082', 59_000 + 30_000), 1, 'one step late is fine');
  assert.equal(matchCode(secret, '287082', 59_000 + 90_000), null);
  assert.equal(matchCode(secret, '28708', 59_000), null);
  const codes = newRecoveryCodes();
  assert.equal(new Set(codes).size, 10);
  assert.equal(plainRecovery(` ${codes[0].toUpperCase()} `), codes[0].replace('-', ''));
});
test('the two-step key is unreadable without APP_SECRET, and changes are noticed', () => {
  process.env.APP_SECRET = 'a-test-secret-that-is-long-enough-123';
  const stored = encrypt('KEY');
  assert.ok(!stored.includes('KEY') && encrypt('KEY') !== stored);
  assert.equal(decrypt(stored), 'KEY');
  const broken = Buffer.from(stored, 'base64'); broken[13] ^= 1;
  assert.throws(() => decrypt(broken.toString('base64')));
  process.env.APP_SECRET = 'another-secret-that-is-long-enough-12';
  assert.throws(() => decrypt(stored));
});
test('the QR code has its three corners and the right size', () => {
  const rows = qrCode('otpauth://totp/LinKod:someone@linkod.example?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=LinKod'), size = rows.length;
  assert.equal((size - 17) % 4, 0);
  assert.ok(rows.every((row) => row.length === size));
  const corner = '1111111,1000001,1011101,1011101,1011101,1000001,1111111';
  for (const [top, left] of [[0, 0], [0, size - 7], [size - 7, 0]]) assert.equal(rows.slice(top, top + 7).map((row) => row.slice(left, left + 7).map(Number).join('')).join(), corner);
  assert.throws(() => qrCode('x'.repeat(400)));
});
test('a calendar file has the right moment and can’t be broken by a name', () => {
  const file = calendarFile({ id: 'abc', date: '2026-06-10', startTime: '09:00', endTime: '09:30', title: 'Visit with Dr. A; B, C\r\nATTENDEE:x', details: 'y'.repeat(200) }, now);
  assert.match(file, /DTSTART:20260610T010000Z\r\n/);
  assert.match(file, /SUMMARY:Visit with Dr\. A\\; B\\, C ATTENDEE:x\r\n/);
  assert.ok(file.split('\r\n').every((line) => Buffer.byteLength(line) <= 75 && !line.startsWith('ATTENDEE')));
});
test('the download is a real ZIP file', async () => {
  const parts: Uint8Array[] = [], hello = Buffer.from('hello');
  for await (const part of zip([{ name: 'a.txt', load: async () => hello }, { name: 'ñ/b.txt', load: async () => Buffer.from('two') }], now)) parts.push(part);
  const file = Buffer.concat(parts), end = file.subarray(-22);
  assert.equal(file.readUInt32LE(0), 0x04034b50);
  assert.equal(file.readUInt32LE(14), crc32(hello));
  assert.equal(end.readUInt32LE(0), 0x06054b50);
  assert.equal(end.readUInt16LE(10), 2);
  assert.equal(file.readUInt32LE(end.readUInt32LE(16)), 0x02014b50, 'the list of files is where the end says');
});
test('devices get a name people recognise', () => {
  assert.equal(deviceName('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'), 'Chrome on Windows');
  assert.equal(deviceName('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605 Version/18.0 Mobile/15E148 Safari/604.1'), 'Safari on iPhone');
  assert.equal(deviceName(null), 'A browser');
});
