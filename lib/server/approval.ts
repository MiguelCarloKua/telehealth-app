// Doctors are checked by an admin before they can meet patients. These are the only functions that change an approval.
import { Appointment } from '@/lib/models/Appointment';
import { Doctor } from '@/lib/models/Doctor';
import { Notification } from '@/lib/models/Notification';
import { User } from '@/lib/models/User';
import { dayKey, startOfDay } from '@/lib/time';
import type { Applicant } from '@/lib/types';
import { HttpError, objectId, text } from './http';
import { limit } from './limit';
import type { Session } from './session';
import { person, type UserRow } from './shape';
import { cancelAhead } from './visits';

type Body = Record<string, unknown>;
const OPEN = { closedAt: null };
const WAITING = { $nin: ['approved', 'declined'] };
const tell = (user: unknown, title: string, message: string) => Notification.create({ user, title, message, type: 'system' });

const exact = (value: unknown) => { if (typeof value !== 'string' || !value) throw new HttpError(400, 'The request was not valid.'); return value; };

/** Spaces and small letters are evened out, so one license can't be used twice by typing it differently. */
export const readLicense = (body: Body) => text(body, 'license', 'Your license number', { max: 40 }).replace(/\s+/g, '').toUpperCase();

export async function tellAdmins(name: string) {
  const admins = await User.find({ role: 'admin', ...OPEN }).distinct('_id');
  await Promise.all(admins.map((id) => tell(id, 'A doctor is waiting', `Check the license of ${name}.`)));
}

/** The details an admin checks. An approved doctor can't change them, or the approval would no longer mean anything. */
export async function changedDetails(session: Session, body: Body) {
  const row = await Doctor.findById(session.id).select('firstname lastname specialty licenseNumber approval').lean<UserRow>();
  const sent = {
    ...(body.first !== undefined && { firstname: text(body, 'first', 'Your first name', { max: 80 }) }),
    ...(body.last !== undefined && { lastname: text(body, 'last', 'Your last name', { max: 80 }) }),
    ...(body.specialty !== undefined && { specialty: text(body, 'specialty', 'Your specialty', { max: 80 }) }),
    ...(body.license !== undefined && { licenseNumber: readLicense(body) }),
  };
  const changed = Object.fromEntries(Object.entries(sent).filter(([key, value]) => value !== row![key as keyof typeof sent]));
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
    Doctor.find(OPEN).select('firstname lastname face email phoneNumber licenseNumber specialty experience location approval approvalNote approvalLog createdAt').sort({ createdAt: 1 }).lean<UserRow[]>(),
    Appointment.aggregate<{ _id: unknown; count: number }>([
      { $match: { status: { $in: ['scheduled', 'rescheduled', 'in_progress'] }, scheduledDate: { $gte: startOfDay(dayKey(new Date())) } } }, { $group: { _id: '$doctor', count: { $sum: 1 } } },
    ]),
  ]);
  const visits = new Map(ahead.map(({ _id, count }) => [String(_id), count]));
  return rows.map((row) => {
    const last = row.approvalLog?.at(-1), approval = row.approval ?? 'waiting';
    return {
      ...person(row), license: approval === 'declined' ? '' : row.licenseNumber ?? '', specialty: row.specialty ?? '', email: row.email, phone: row.phoneNumber, years: row.experience ?? 0,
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
    const checked = { firstname: exact(seen.first), lastname: exact(seen.last), specialty: exact(seen.specialty), licenseNumber: exact(seen.license) };
    const saved = await Doctor.updateOne({ _id: id, ...OPEN, approval: WAITING, ...checked }, { $set: { approval: 'approved', approvalNote: '' }, $push: { approvalLog: { ...entry('approved'), license: checked.licenseNumber } } });
    if (!saved.matchedCount) throw stale();
    await tell(id, 'You’re approved', 'Patients can find and book you now. Check that your hours are set.');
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
