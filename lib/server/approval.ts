// Doctors are checked by an admin before they can meet patients. These are the only functions that change an approval.
import { Appointment } from '@/lib/models/Appointment';
import { Doctor } from '@/lib/models/Doctor';
import { User } from '@/lib/models/User';
import { addDays, dayKey, isDayKey, longDayText, startOfDay } from '@/lib/time';
import type { Applicant } from '@/lib/types';
import { HttpError, objectId, text } from './http';
import { limit } from './limit';
import { notify } from './notify';
import type { Session } from './session';
import { person, type UserRow } from './shape';
import { cancelAhead } from './visits';
import { checkWaits } from './waitlist';

type Body = Record<string, unknown>;
const OPEN = { closedAt: null };
const WAITING = { $nin: ['approved', 'declined'] };
/** About the doctor's own standing, so it is never something they can switch off. */
const tell = (user: unknown, title: string, message: string) => notify(user, 'security', { title, message, link: '/dashboard' });

const exact = (value: unknown) => { if (typeof value !== 'string' || !value) throw new HttpError(400, 'The request was not valid.'); return value; };

/** Spaces and small letters are evened out, so one license can't be used twice by typing it differently. */
export const readLicense = (body: Body) => text(body, 'license', 'Your license number', { max: 40 }).replace(/\s+/g, '').toUpperCase();

/** The last day the license is valid, or null when it was left empty. */
export function readExpiry(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  const today = dayKey(new Date());
  if (!isDayKey(value) || value > addDays(today, 3700)) throw new HttpError(400, 'Check the expiry date on the license.');
  if (value < today) throw new HttpError(400, 'That license has expired. Renew it with the PRC first.');
  return value;
}

export async function tellAdmins(name: string) {
  const admins = await User.find({ role: 'admin', ...OPEN }).distinct('_id');
  await Promise.all(admins.map((id) => notify(id, 'doctors', { title: 'A doctor is waiting', message: `Check the license of ${name}.`, link: '/dashboard' })));
}

/** The details an admin checks. An approved doctor can't change them, or the approval would no longer mean anything. */
export async function changedDetails(session: Session, body: Body) {
  const row = await Doctor.findById(session.id).select('firstname lastname specialty licenseNumber licenseExpires approval').lean<UserRow>();
  const sent = {
    ...(body.first !== undefined && { firstname: text(body, 'first', 'Your first name', { max: 80 }) }),
    ...(body.last !== undefined && { lastname: text(body, 'last', 'Your last name', { max: 80 }) }),
    ...(body.specialty !== undefined && { specialty: text(body, 'specialty', 'Your specialty', { max: 80 }) }),
    ...(body.license !== undefined && { licenseNumber: readLicense(body) }),
    ...(body.expires !== undefined && { licenseExpires: readExpiry(body.expires) }),
  };
  const changed = Object.fromEntries(Object.entries(sent).filter(([key, value]) => value !== (row![key as keyof typeof sent] ?? null)));
  if (!Object.keys(changed).length) return null;
  if (row!.approval === 'approved') throw new HttpError(409, 'Your name, specialty and license were checked, so they can’t be changed here.');
  if (row!.approval === 'declined' && !changed.licenseNumber) throw new HttpError(400, 'Enter your license number again.');
  if (changed.licenseNumber && await Doctor.exists({ licenseNumber: changed.licenseNumber, _id: { $ne: session.id } })) throw new HttpError(409, 'That license number already has an account.');
  await limit(`resend|${session.id}`, 10, 24 * 60, 'You’ve changed your details many times today. Try again tomorrow.');
  return changed;
}
export async function saveDoctor(session: Session, change: Record<string, unknown>, details: Record<string, unknown> | null) {
  if (!details) return void await Doctor.updateOne({ _id: session.id }, { $set: change });
  // The filter stops new details from slipping in behind an approval given a moment ago.
  const saved = await Doctor.updateOne({ _id: session.id, approval: { $ne: 'approved' } }, { $set: { ...change, ...details, approval: 'waiting', approvalNote: '' } });
  if (!saved.matchedCount) throw new HttpError(409, 'You were just approved, so these details can’t be changed.');
  await tellAdmins(`Dr. ${details.firstname ?? session.first} ${details.lastname ?? session.last}`);
}

export async function listApplicants(): Promise<Applicant[]> {
  const [rows, ahead] = await Promise.all([
    Doctor.find(OPEN).select('firstname lastname face email phoneNumber licenseNumber licenseExpires availableSlots specialty experience location approval approvalNote approvalLog createdAt').sort({ createdAt: 1 }).lean<UserRow[]>(),
    Appointment.aggregate<{ _id: unknown; count: number }>([
      { $match: { status: { $in: ['scheduled', 'rescheduled', 'in_progress'] }, scheduledDate: { $gte: startOfDay(dayKey(new Date())) } } }, { $group: { _id: '$doctor', count: { $sum: 1 } } },
    ]),
  ]);
  const visits = new Map(ahead.map(({ _id, count }) => [String(_id), count]));
  return rows.map((row) => {
    const last = row.approvalLog?.findLast(({ status }) => status !== 'expiry'), approval = row.approval ?? 'waiting';
    return {
      ...person(row), license: approval === 'declined' ? '' : row.licenseNumber ?? '', expires: row.licenseExpires ?? null, hasHours: !!row.availableSlots?.length, specialty: row.specialty ?? '', email: row.email, phone: row.phoneNumber, years: row.experience ?? 0,
      place: row.location?.barangay || null, joined: dayKey(row.createdAt ?? row._id.getTimestamp()), approval, note: row.approvalNote ?? '',
      decided: last && approval !== 'waiting' ? { on: dayKey(last.at), by: last.byName } : null, visitsAhead: visits.get(String(row._id)) ?? 0,
    };
  });
}

export async function decide(admin: Session, doctorId: string, body: Body) {
  const id = objectId(doctorId, 'doctor');
  const row = await Doctor.findOne({ _id: id, ...OPEN }).select('lastname licenseNumber').lean<UserRow>();
  if (!row) throw new HttpError(404, 'We couldn’t find that doctor.');
  const entry = (status: string, note = '') => ({ status, note, license: row.licenseNumber, at: new Date(), by: admin.id, byName: `${admin.first} ${admin.last}` });
  const stale = () => new HttpError(409, 'This doctor’s details just changed. Look at them again.');

  if (body.action === 'approve') {
    // The admin sends back what they checked. If the doctor edited it in the meantime, nothing is approved.
    const seen = (body.seen ?? {}) as Body;
    const checked = { firstname: exact(seen.first), lastname: exact(seen.last), specialty: exact(seen.specialty), licenseNumber: exact(seen.license), licenseExpires: seen.expires === undefined || seen.expires === null ? null : exact(seen.expires) };
    const saved = await Doctor.updateOne({ _id: id, ...OPEN, approval: WAITING, ...checked }, { $set: { approval: 'approved', approvalNote: '' }, $push: { approvalLog: { ...entry('approved'), license: checked.licenseNumber } } });
    if (!saved.matchedCount) throw stale();
    await tell(id, 'You’re approved', 'Patients can find and book you now. Check that your hours are set.');
    return;
  }
  if (body.action === 'expiry') {
    const expires = readExpiry(body.expires);
    const saved = await Doctor.updateOne({ _id: id, ...OPEN, approval: 'approved' }, { $set: { licenseExpires: expires }, $push: { approvalLog: entry('expiry', expires ?? 'removed') } });
    if (!saved.matchedCount) throw stale();
    if (expires) await tell(id, 'Your license date was updated', `An admin saved that your license is valid until ${longDayText(expires)}.`);
    await checkWaits(id);
    return;
  }
  if (body.action !== 'decline' && body.action !== 'remove') throw new HttpError(400, 'The request was not valid.');
  const note = text(body, 'note', 'The reason', { max: 300 });
  const removing = body.action === 'remove';
  // The license number is let go, so a declined account can't keep the real owner from signing up.
  const saved = await Doctor.updateOne({ _id: id, ...OPEN, licenseNumber: row.licenseNumber, approval: removing ? 'approved' : WAITING },
    { $set: { approval: 'declined', approvalNote: note, licenseNumber: `declined-${id}` }, $push: { approvalLog: entry(removing ? 'removed' : 'declined', note) } });
  if (!saved.matchedCount) throw stale();
  await cancelAhead('doctor', id, `Dr. ${row.lastname} is no longer seeing patients on LinKod, so your visit is cancelled. You can book another doctor.`);
  await tell(id, removing ? 'Your approval was removed' : 'You weren’t approved', note);
}
