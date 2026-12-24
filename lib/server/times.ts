// When doctors are free.
import { Appointment } from '@/lib/models/Appointment';
import { Doctor } from '@/lib/models/Doctor';
import type { Availability } from '@/lib/slots';
import { dayKey, startOfDay } from '@/lib/time';
import { HttpError, objectId } from './http';
import type { UserRow } from './shape';

export const ACTIVE = ['scheduled', 'rescheduled', 'in_progress'];
/** Doctors patients can find and book: approved, open, and with a license that has not run out. */
export const listed = (now: Date) => ({ closedAt: null, approval: 'approved', $or: [{ licenseExpires: null }, { licenseExpires: { $gte: dayKey(now) } }] });

export async function takenTimes(filter: Record<string, unknown>, from: string, except?: string) {
  const rows = await Appointment.find({ ...filter, status: { $in: ACTIVE }, scheduledDate: { $gte: startOfDay(from) }, ...(except ? { _id: { $ne: except } } : {}) })
    .select('doctor scheduledDate startTime endTime').lean<{ doctor: unknown; scheduledDate: Date; startTime: string; endTime: string }[]>();
  return rows.map((row) => ({ doctor: String(row.doctor), date: dayKey(row.scheduledDate), startTime: row.startTime, endTime: row.endTime }));
}
export const openHours = (doctor: UserRow, taken: Availability['taken']): Availability =>
  ({ hours: doctor.availableSlots ?? [], blocked: doctor.blockedDates ?? [], buffer: doctor.buffer ?? 0, pause: doctor.pause ?? null, until: doctor.licenseExpires ?? null, taken });
export async function availability(doctorId: string, now: Date, except?: string): Promise<Availability & { doctor: UserRow }> {
  const doctor = await Doctor.findOne({ _id: objectId(doctorId, 'doctor'), ...listed(now) }).lean<UserRow>();
  if (!doctor) throw new HttpError(404, 'We couldn’t find that doctor.');
  return { doctor, ...openHours(doctor, await takenTimes({ doctor: doctorId }, dayKey(now), except)) };
}
