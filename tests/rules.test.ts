import assert from 'node:assert/strict';
import test from 'node:test';
import { AREAS, findArea, kmBetween } from '../lib/areas.ts';
import { freeTimes, isFree, nextFree } from '../lib/slots.ts';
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
