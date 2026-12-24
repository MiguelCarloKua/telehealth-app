import { Rating } from '@/lib/models/Rating';
import { HttpError, readBody, route, text } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';
import { ownVisit } from '@/lib/server/visits';

/** Patients rate their own finished visits, once. The doctor comes from the visit. Comments show on the doctor's profile, and the form says so. */
export const POST = route(async (request) => {
  const session = await requireSession('patient');
  const body = await readBody(request);
  const visit = await ownVisit(session, String(body.visitId));
  if (visit.status !== 'completed') throw new HttpError(409, 'You can rate a visit after it finishes.');
  const { stars } = body;
  if (typeof stars !== 'number' || !Number.isInteger(stars) || stars < 1 || stars > 5) throw new HttpError(400, 'Pick 1 to 5 stars.');
  const reason = text(body, 'reason', 'Your comment', { max: 1000, optional: true });
  if (await Rating.exists({ appointment: visit._id })) throw new HttpError(409, 'You already rated this visit.');
  await Rating.create({ appointment: visit._id, doctor: visit.doctor?._id, patient: visit.patient?._id, stars, reason, shown: !!reason });
});
