import { Rating } from '@/lib/models/Rating';
import { Doctor } from '@/lib/models/Doctor';
import { Patient } from '@/lib/models/Patient';
import { route, readBody, type WithId } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';
import type { UserRow } from '@/lib/server/shape';
import { availability } from '@/lib/server/times';
import { changeVisit, patientRecords, showVisit } from '@/lib/server/visits';
import { nextFree } from '@/lib/slots';

/** One visit with everything the doctor wrote for it. */
export const GET = route<WithId>(async (_request, { params }) => {
  const session = await requireSession();
  const { id } = await params;
  const visit = await showVisit(session, id);
  const now = new Date();
  const [{ notes, prescriptions }, rating, open, patient, doctor] = await Promise.all([
    patientRecords(visit.patient.id, { appointment: id }),
    Rating.findOne({ appointment: id }).select('stars reason').lean<{ stars: number; reason: string }>(),
    visit.doctor.id ? availability(visit.doctor.id, now).catch(() => null) : null,
    Patient.findById(visit.patient.id || null).select('dateOfBirth').lean<UserRow>(), Doctor.findById(visit.doctor.id || null).select('licenseNumber closedAt').lean<UserRow>(),
  ]);
  const note = notes[0] ?? null;
  const next = open && nextFree(open, now);
  return {
    visit, note, prescriptions, rating: rating && { stars: rating.stars, reason: rating.reason }, next,
    paper: { birthday: patient?.dateOfBirth?.toISOString().slice(0, 10) ?? null, license: doctor && !doctor.closedAt ? doctor.licenseNumber ?? '' : '' },
    followUp: open && note?.followUp && next ? nextFree(open, now, note.followUp > next.date ? note.followUp : next.date) : null,
  };
});
export const PATCH = route<WithId>(async (request, { params }) => changeVisit(await requireSession(), (await params).id, await readBody(request)));
