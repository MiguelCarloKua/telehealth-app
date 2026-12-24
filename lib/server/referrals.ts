import { Appointment } from '@/lib/models/Appointment';
import { Doctor } from '@/lib/models/Doctor';
import { Referral } from '@/lib/models/Referral';
import { dayKey } from '@/lib/time';
import type { ReferralItem } from '@/lib/types';
import { peopleOf } from './family';
import { HttpError, objectId, text } from './http';
import { notify } from './notify';
import type { Session } from './session';
import { doctorPerson, person, withPatient, type UserRow } from './shape';
import { listed } from './times';
import { requirePatientOf } from './visits';

interface Row { _id: unknown; patient: UserRow | null; from: UserRow | null; to: UserRow | null; reason: string; status: ReferralItem['status']; createdAt: Date }
const doctor = (path: string) => ({ path, model: Doctor, select: 'firstname lastname profileImage face specialty' });

/** Patients see referrals for them and their family. Doctors see the ones they sent. */
export async function listReferrals(session: Session): Promise<ReferralItem[]> {
  const own = session.role === 'patient' ? { patient: { $in: await peopleOf(session) } } : { from: session.id };
  const rows = await Referral.find(own).sort({ createdAt: -1 }).limit(100).populate([doctor('from'), doctor('to'), withPatient]).lean<Row[]>();
  return rows.map((row) => ({ id: String(row._id), from: doctorPerson(row.from), to: doctorPerson(row.to), patient: person(row.patient), reason: row.reason, sent: dayKey(row.createdAt), status: row.status }));
}
export async function sendReferral(session: Session, body: Record<string, unknown>) {
  const patient = objectId(body.patientId, 'patient'), to = objectId(body.doctorId, 'doctor'), reason = text(body, 'reason', 'The reason', { max: 500 });
  await requirePatientOf(session, patient);
  if (to === session.id) throw new HttpError(400, 'Pick another doctor.');
  const other = await Doctor.findOne({ _id: to, ...listed(new Date()) }).select('lastname').lean<UserRow>();
  if (!other) throw new HttpError(404, 'We couldn’t find that doctor.');
  if (await Referral.exists({ patient, from: session.id, to, status: 'sent' })) throw new HttpError(409, `You already referred this patient to Dr. ${other.lastname}.`);
  await Referral.create({ patient, from: session.id, to, reason });
  await Promise.all([
    notify(patient, 'records', { title: 'Your doctor suggests someone', message: `Dr. ${session.last} suggests seeing Dr. ${other.lastname}. You decide whether to book.`, link: '/dashboard' }),
    // No name here: the other doctor learns who it is when the patient books.
    notify(to, 'requests', { title: 'A patient was referred to you', message: `Dr. ${session.last} suggested you to a patient. You’ll see who, and why, if they book you.` }),
  ]);
}
export async function dismissReferral(session: Session, id: string) {
  const done = await Referral.updateOne({ _id: objectId(id, 'referral'), patient: { $in: await peopleOf(session) }, status: 'sent' }, { $set: { status: 'dismissed' } });
  if (!done.matchedCount) throw new HttpError(404, 'We couldn’t find that referral.');
}
/** Why a patient was sent to this doctor. Only once they booked. */
export async function referredBy(session: Session, patient: string) {
  const row = await Referral.findOne({ patient, to: session.id, status: 'booked' }).sort({ createdAt: -1 }).populate(doctor('from')).lean<Row & { visit: unknown }>();
  if (!row || !(await Appointment.exists({ _id: row.visit, status: { $ne: 'cancelled' } }))) return null;
  return { doctor: row.from ? `Dr. ${row.from.firstname} ${row.from.lastname}` : 'Another doctor', reason: row.reason };
}
