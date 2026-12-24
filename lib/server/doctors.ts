import { Doctor } from '@/lib/models/Doctor';
import { Patient } from '@/lib/models/Patient';
import { Rating } from '@/lib/models/Rating';
import { findArea, kmBetween } from '@/lib/areas';
import { freeDays } from '@/lib/slots';
import { dayKey, monthName } from '@/lib/time';
import type { DoctorCard, DoctorProfile, VisitType } from '@/lib/types';
import { HttpError, objectId } from './http';
import type { Session } from './session';
import { person, type UserRow } from './shape';
import { listed, openHours, takenTimes } from './times';

type Area = ReturnType<typeof findArea>;
export async function areaOf(session: Session) {
  if (session.role !== 'patient') return null;
  return findArea((await Patient.findById(session.id).select('area').lean<{ area?: string }>())?.area);
}
export async function savedOf(session: Session) {
  if (session.role !== 'patient') return new Set<string>();
  return new Set(((await Patient.findById(session.id).select('savedDoctors').lean<UserRow>())?.savedDoctors ?? []).map(String));
}
export const offersOf = (row: UserRow): VisitType[] => (row.offers?.length ? row.offers : ['video', 'live_chat']);

/** Every approved doctor with their real distance, free days and real ratings. Nearest first when the area is known. */
export async function listDoctors(area: Area, now = new Date(), { saved = new Set<string>(), only }: { saved?: Set<string>; only?: string } = {}): Promise<DoctorCard[]> {
  const [rows, taken, ratings] = await Promise.all([
    Doctor.find({ ...listed(now), ...(only ? { _id: only } : {}) }).select('firstname lastname profileImage face specialty experience bio expertiseTags availableSlots blockedDates location languages fee offers buffer pause licenseExpires').lean<UserRow[]>(),
    takenTimes(only ? { doctor: only } : {}, dayKey(now)),
    Rating.aggregate<{ _id: unknown; average: number; count: number }>([{ $group: { _id: '$doctor', average: { $avg: '$stars' }, count: { $sum: 1 } } }]),
  ]);
  const rated = new Map(ratings.map((rating) => [String(rating._id), { average: Math.round(rating.average * 10) / 10, count: rating.count }]));
  return rows.map((row) => {
    const id = String(row._id);
    const { lat, lng } = row.location?.coordinates ?? {};
    const open = freeDays(openHours(row, taken.filter((visit) => visit.doctor === id)), now).filter(({ times }) => times.length);
    return {
      ...person(row), specialty: row.specialty ?? '', years: row.experience ?? 0, bio: row.bio ?? '', treats: row.expertiseTags ?? [],
      place: row.location?.barangay ? [...new Set([row.location.barangay, row.location.city])].filter(Boolean).join(', ') : null,
      km: area && lat && lng ? Math.round(kmBetween(area, { lat, lng }) * 10) / 10 : null,
      next: open[0] ? { date: open[0].date, startTime: open[0].times[0] } : null, openDays: open.map(({ date }) => date),
      rating: rated.get(id) ?? null, languages: row.languages ?? [], fee: row.fee ?? null, offers: offersOf(row), saved: saved.has(id),
    };
  }).sort((a, b) => (a.km ?? 9999) - (b.km ?? 9999) || (a.next ? `${a.next.date}${a.next.startTime}` : '9').localeCompare(b.next ? `${b.next.date}${b.next.startTime}` : '9') || a.last.localeCompare(b.last));
}

export async function doctorProfile(session: Session, doctorId: string): Promise<DoctorProfile> {
  const id = objectId(doctorId, 'doctor');
  const [card] = await listDoctors(await areaOf(session), new Date(), { saved: await savedOf(session), only: id });
  if (!card) throw new HttpError(404, 'We couldn’t find that doctor.');
  const [row, ratings] = await Promise.all([
    Doctor.findById(id).select('availableSlots').lean<UserRow>(),
    Rating.find({ doctor: id }).sort({ createdAt: -1 }).limit(500).populate({ path: 'patient', model: Patient, select: 'firstname lastname prefs guardian' })
      .lean<{ _id: unknown; stars: number; reason?: string; shown?: boolean; name?: string; createdAt: Date; patient: UserRow | null }[]>(),
  ]);
  return {
    ...card, hours: (row?.availableSlots ?? []).map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime })),
    spread: [5, 4, 3, 2, 1].map((stars) => ratings.filter((rating) => rating.stars === stars).length),
    reviews: ratings.filter((rating) => rating.shown && rating.reason).slice(0, 50).map((rating) => {
      const named = (rating.patient?.prefs as { privacy?: { ratingName?: boolean } } | undefined)?.privacy?.ratingName === true && !rating.patient?.guardian;
      const day = dayKey(rating.createdAt);
      return { id: String(rating._id), stars: rating.stars, text: rating.reason!, name: named ? `${rating.patient!.firstname} ${rating.patient!.lastname[0]}.` : 'A patient', month: `${monthName(day)} ${day.slice(0, 4)}` };
    }),
  };
}
