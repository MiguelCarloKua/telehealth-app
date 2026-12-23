import { Rating } from '@/lib/models/Rating';
import { route, readBody, type WithId } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';
import { availability, changeVisit, patientRecords, showVisit } from '@/lib/server/visits';
import { nextFree } from '@/lib/slots';

/** One visit with everything the doctor wrote for it. */
export const GET = route<WithId>(async (_request, { params }) => {
  const session = await requireSession();
  const { id } = await params;
  const visit = await showVisit(session, id);
  const now = new Date();
  const [{ notes, prescriptions }, rating, open] = await Promise.all([
    patientRecords(visit.patient.id, { appointment: id }),
    Rating.findOne({ appointment: id }).select('stars reason').lean<{ stars: number; reason: string }>(),
    visit.doctor.id ? availability(visit.doctor.id, now).catch(() => null) : null,
  ]);
  const note = notes[0] ?? null;
  const next = open && nextFree(open, now);
  return {
    visit, note, prescriptions, rating: rating && { stars: rating.stars, reason: rating.reason }, next,
    followUp: open && note?.followUp && next ? nextFree(open, now, note.followUp > next.date ? note.followUp : next.date) : null,
  };
});
export const PATCH = route<WithId>(async (request, { params }) => changeVisit(await requireSession(), (await params).id, await readBody(request)));
