import { Patient } from '@/lib/models/Patient';
import { User } from '@/lib/models/User';
import { findArea } from '@/lib/areas';
import { LANGUAGES } from '@/lib/languages';
import { MAX_FEE } from '@/lib/money';
import { settingsOf } from '@/lib/settings';
import { closeAccount } from '@/lib/server/account';
import { changedDetails, saveDoctor } from '@/lib/server/approval';
import { readBasics } from '@/lib/server/basics';
import { offersOf } from '@/lib/server/doctors';
import { HttpError, image, numberIn, readBody, route, text, textList } from '@/lib/server/http';
import { mailReady } from '@/lib/server/mail';
import { notify } from '@/lib/server/notify';
import { checkPassword, newPassword } from '@/lib/server/password';
import { endAllSessions, endSession, requireAccount, startSession } from '@/lib/server/session';
import { dropTokens } from '@/lib/server/tokens';
import { person, type UserRow } from '@/lib/server/shape';
import { twoStepState } from '@/lib/server/twostep';
import { checkWaits } from '@/lib/server/waitlist';
import { blockedDay, type Hours } from '@/lib/slots';
import { dayKey, isDayKey, isTime, weekday } from '@/lib/time';
import type { Me } from '@/lib/types';

const DAYS = Array.from({ length: 7 }, (_, i) => weekday(`2024-01-0${i + 1}`)); // Monday first

async function show(id: string): Promise<Me> {
  const [row, twoStep] = await Promise.all([User.findById(id).select('-password').lean<UserRow>(), twoStepState(id)]);
  if (!row) throw new HttpError(401, 'Please log in again.');
  const doctor = row.role === 'doctor';
  return {
    ...person(row), role: row.role, approval: doctor ? row.approval ?? 'waiting' : null, approvalNote: row.approvalNote ?? '', email: row.email, phone: row.phoneNumber, emailConfirmed: !!row.emailConfirmedAt, mailWorks: mailReady(),
    birthday: row.dateOfBirth?.toISOString().slice(0, 10) ?? null, gender: row.gender ?? '',
    height: row.height ?? null, weight: row.weight ?? null, bloodType: row.bloodType ?? null, allergies: row.allergies ?? [], conditions: row.medicalHistory ?? [],
    area: (doctor ? row.location?.barangay : row.area) || null, onboarded: row.role !== 'patient' || (row.height ?? 0) > 0,
    specialty: row.specialty ?? '', bio: row.bio ?? '', years: row.experience ?? 0, license: row.approval === 'declined' ? '' : row.licenseNumber ?? '', expires: row.licenseExpires ?? null, treats: row.expertiseTags ?? [],
    hours: (row.availableSlots ?? []).map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime })),
    blocked: (row.blockedDates ?? []).map(blockedDay).filter((day) => day >= dayKey(new Date())).sort(),
    languages: row.languages ?? [], fee: row.fee ?? null, buffer: row.buffer ?? 0, pause: row.pause ? { startTime: row.pause.startTime, endTime: row.pause.endTime } : null, offers: offersOf(row),
    settings: settingsOf(row.role, row.prefs), twoStep,
  };
}

function readHours(value: unknown): Hours[] {
  if (!Array.isArray(value) || value.length > 21) throw new HttpError(400, 'Your hours are not valid.');
  const hours = value.map((item) => {
    const { dayOfWeek, startTime, endTime } = (item ?? {}) as Hours;
    if (!DAYS.includes(dayOfWeek) || !isTime(startTime) || !isTime(endTime)) throw new HttpError(400, 'Your hours are not valid.');
    if (startTime >= endTime) throw new HttpError(400, `On ${dayOfWeek}, the end time should be after the start time.`);
    return { dayOfWeek, startTime, endTime };
  });
  const clash = hours.find((a, i) => hours.some((b, n) => n > i && a.dayOfWeek === b.dayOfWeek && a.startTime < b.endTime && b.startTime < a.endTime));
  if (clash) throw new HttpError(400, `On ${clash.dayOfWeek}, two of your hours overlap.`);
  return hours;
}

export const GET = route(async () => show((await requireAccount()).id));

/** Changes only the fields listed here. Role, approval, email and everything else are ignored. */
export const PATCH = route(async (request) => {
  const session = await requireAccount();
  const body = await readBody(request);
  const change: Record<string, unknown> = {};
  const has = (key: string) => body[key] !== undefined;

  if (has('newPassword')) {
    await checkPassword(session.id, body.password, 'Your current password is not right.');
    change.password = await newPassword(body.newPassword);
  }
  const changed = async () => { // logs out every other device
    if (!change.password) return;
    await endAllSessions(session.id);
    await dropTokens(session.id); // or a link asked for earlier could still move the account to another email
    await startSession(session.id);
    await notify(session.id, 'security', { title: 'Your password was changed', message: 'Every other device was logged out. If this wasn’t you, use “Forgot your password?” on the login page right away.', link: '/settings/security' });
  };
  if (session.role === 'admin') { // an admin has a password and nothing else to change here
    await User.updateOne({ _id: session.id }, { $set: change });
    await changed();
    return show(session.id);
  }
  if (has('image')) change.profileImage = image(body.image);
  if (has('phone')) {
    const phone = text(body, 'phone', 'Your phone number', { max: 20 }).replace(/[\s-]/g, '');
    if (!/^\+?\d{7,15}$/.test(phone)) throw new HttpError(400, 'That phone number doesn’t look right.');
    if (await User.exists({ phoneNumber: phone, _id: { $ne: session.id } })) throw new HttpError(409, 'That phone number already has an account.');
    change.phoneNumber = phone;
  }
  const area = has('area') ? findArea(body.area as string) : null;
  if (has('area') && !area) throw new HttpError(400, 'Pick an area from the list.');

  if (session.role === 'patient') {
    if (has('last')) change.lastname = text(body, 'last', 'Your last name', { max: 80 });
    if (area) change.area = area.name;
    Object.assign(change, readBasics(body));
    await Patient.updateOne({ _id: session.id }, { $set: change });
  } else {
    if (area) change.location = { barangay: area.name, city: area.city, coordinates: { lat: area.lat, lng: area.lng } };
    if (has('bio')) change.bio = text(body, 'bio', 'Your bio', { max: 1000, optional: true });
    if (has('years')) change.experience = numberIn(body.years, 'Years of experience', 0, 80) ?? 0;
    if (has('treats')) change.expertiseTags = textList(body.treats, 'What you treat');
    if (has('fee')) { const fee = numberIn(body.fee, 'Your fee', 0, MAX_FEE); change.fee = fee === null ? null : Math.round(fee); }
    if (has('languages')) {
      change.languages = textList(body.languages, 'Languages');
      if ((change.languages as string[]).some((name) => !LANGUAGES.includes(name))) throw new HttpError(400, 'Pick languages from the list.');
    }
    if (has('offers')) {
      change.offers = textList(body.offers, 'Kinds of visit');
      if (!(change.offers as string[]).length || (change.offers as string[]).some((kind) => kind !== 'video' && kind !== 'live_chat')) throw new HttpError(400, 'Offer at least one: video calls or chat.');
    }
    if (has('buffer')) {
      if (![0, 5, 10, 15, 30].includes(body.buffer as number)) throw new HttpError(400, 'Pick a rest time from the list.');
      change.buffer = body.buffer;
    }
    if (has('pause')) {
      const pause = body.pause as Hours | null;
      if (pause && (!isTime(pause.startTime) || !isTime(pause.endTime) || pause.startTime >= pause.endTime)) throw new HttpError(400, 'Your break should end after it starts.');
      change.pause = pause ? { startTime: pause.startTime, endTime: pause.endTime } : null;
    }
    if (has('hours')) change.availableSlots = readHours(body.hours);
    if (has('blocked')) {
      if (!Array.isArray(body.blocked) || body.blocked.length > 366 || !body.blocked.every(isDayKey)) throw new HttpError(400, 'Your time off is not valid.');
      change.blockedDates = [...new Set(body.blocked)].sort();
    }
    await saveDoctor(session, change, await changedDetails(session, body));
    if (session.approved && ['hours', 'blocked', 'buffer', 'pause'].some(has)) await checkWaits(session.id);
  }
  await changed();
  return show(session.id);
});

export const DELETE = route(async (request) => {
  const session = await requireAccount();
  if (session.role === 'admin') throw new HttpError(403, 'Admin accounts can’t be deleted here.');
  await checkPassword(session.id, (await readBody(request)).password);
  await endSession();
  await closeAccount(session);
});
