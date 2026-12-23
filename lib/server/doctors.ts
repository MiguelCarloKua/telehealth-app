import { Doctor } from '@/lib/models/Doctor';
import { Patient } from '@/lib/models/Patient';
import { Rating } from '@/lib/models/Rating';
import { findArea, kmBetween } from '@/lib/areas';
import { nextFree } from '@/lib/slots';
import { dayKey } from '@/lib/time';
import type { DoctorCard } from '@/lib/types';
import type { Session } from './session';
import { person, type UserRow } from './shape';
import { takenTimes } from './visits';

export async function areaOf(session: Session) {
  if (session.role !== 'patient') return null;
  return findArea((await Patient.findById(session.id).select('area').lean<{ area?: string }>())?.area);
}

/** Every approved doctor with their real distance, next free time and real ratings. Nearest first when the area is known. */
export async function listDoctors(area: ReturnType<typeof findArea>, now = new Date()): Promise<DoctorCard[]> {
  const [rows, taken, ratings] = await Promise.all([
    Doctor.find({ closedAt: null, approval: 'approved' }).select('firstname lastname profileImage face specialty experience bio expertiseTags availableSlots blockedDates location').lean<UserRow[]>(),
    takenTimes({}, dayKey(now)),
    Rating.aggregate<{ _id: unknown; average: number; count: number }>([{ $group: { _id: '$doctor', average: { $avg: '$stars' }, count: { $sum: 1 } } }]),
  ]);
  const rated = new Map(ratings.map((rating) => [String(rating._id), { average: Math.round(rating.average * 10) / 10, count: rating.count }]));
  return rows.map((row) => {
    const id = String(row._id);
    const { lat, lng } = row.location?.coordinates ?? {};
    return {
      ...person(row), specialty: row.specialty ?? '', years: row.experience ?? 0, bio: row.bio ?? '', treats: row.expertiseTags ?? [],
      place: row.location?.barangay ? [...new Set([row.location.barangay, row.location.city])].filter(Boolean).join(', ') : null,
      km: area && lat && lng ? Math.round(kmBetween(area, { lat, lng }) * 10) / 10 : null,
      next: nextFree({ hours: row.availableSlots ?? [], blocked: row.blockedDates ?? [], taken: taken.filter((visit) => visit.doctor === id) }, now),
      rating: rated.get(id) ?? null,
    };
  }).sort((a, b) => (a.km ?? 9999) - (b.km ?? 9999) || (a.next ? `${a.next.date}${a.next.startTime}` : '9').localeCompare(b.next ? `${b.next.date}${b.next.startTime}` : '9') || a.last.localeCompare(b.last));
}
