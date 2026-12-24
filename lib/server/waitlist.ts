import { Wait } from '@/lib/models/Wait';
import { BOOKING_DAYS, freeTimes, isFull } from '@/lib/slots';
import { addDays, dayKey, dayText, isDayKey, startOfDay, timeText } from '@/lib/time';
import { HttpError, objectId } from './http';
import { peopleOf, subject } from './family';
import { notify } from './notify';
import type { Session } from './session';
import { availability } from './times';
import { withDoctor, withPatient, doctorPerson, person, type UserRow } from './shape';
import type { WaitingDay } from '@/lib/types';

export async function joinWait(session: Session, body: Record<string, unknown>) {
  const patient = await subject(session, body.for), doctor = objectId(body.doctorId, 'doctor'), now = new Date(), date = body.date;
  if (!isDayKey(date) || date < dayKey(now) || date > addDays(dayKey(now), BOOKING_DAYS)) throw new HttpError(400, 'Pick a day in the next four weeks.');
  if (!isFull(await availability(doctor, now), date, now)) throw new HttpError(409, 'That day isn’t full. Look at the free times again.');
  if (await Wait.countDocuments({ patient }) >= 10) throw new HttpError(409, 'You’re already waiting for 10 days. Stop waiting for one first.');
  await Wait.updateOne({ patient, doctor, date }, { $set: { told: false }, $setOnInsert: { expiresAt: startOfDay(addDays(date, 1)) } }, { upsert: true });
}
export async function listWaits(session: Session): Promise<WaitingDay[]> {
  const rows = await Wait.find({ patient: { $in: await peopleOf(session) }, date: { $gte: dayKey(new Date()) } }).sort({ date: 1 }).populate([withDoctor, withPatient]).lean<{ _id: unknown; doctor: UserRow | null; patient: UserRow | null; date: string; told: boolean }[]>();
  return rows.map((row) => ({ id: String(row._id), doctor: doctorPerson(row.doctor), patient: person(row.patient), date: row.date, open: row.told }));
}
export async function leaveWait(session: Session, id: string) {
  const gone = await Wait.deleteOne({ _id: objectId(id, 'day'), patient: { $in: await peopleOf(session) } });
  if (!gone.deletedCount) throw new HttpError(404, 'We couldn’t find that day.');
}

/** Called whenever something may have changed on a doctor's days. People are told once for each time a full day opens. */
export async function checkWaits(doctorId: string, dates?: string[]) {
  const now = new Date(), filter = { doctor: doctorId, date: dates ? { $in: dates } : { $gte: dayKey(now) } };
  const days = await Wait.find(filter).distinct('date');
  if (!days.length) return 0;
  const open = await availability(doctorId, now).catch(() => null);
  if (!open) return 0;
  let told = 0;
  for (const date of days as string[]) {
    const [first] = freeTimes(open, date, now);
    if (!first) { await Wait.updateMany({ doctor: doctorId, date, told: true }, { $set: { told: false } }); continue; }
    for (const id of await Wait.find({ doctor: doctorId, date, told: false }).distinct('_id')) {
      const row = await Wait.findOneAndUpdate({ _id: id, told: false }, { $set: { told: true }, $inc: { round: 1 } }, { returnDocument: 'after' }).lean<{ patient: unknown; round: number }>();
      if (row && await notify(row.patient, 'openings', {
        title: 'A time opened', message: `Dr. ${open.doctor.lastname} has ${timeText(first)} free on ${dayText(date)}. The first person to book gets it.`,
        link: `/doctors?doctor=${doctorId}&day=${date}&for=${row.patient}`, key: `wait|${id}|${row.round}`,
      })) told++;
    }
  }
  return told;
}
