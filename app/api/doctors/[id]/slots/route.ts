import { objectId, route, type WithId } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';
import { availability } from '@/lib/server/times';
import { ownVisit } from '@/lib/server/visits';
import { freeDays } from '@/lib/slots';

/** Free times only. Who booked the others is never sent. `visit` leaves out the visit being moved. */
export const GET = route<WithId>(async (request, { params }) => {
  const session = await requireSession();
  const moving = request.nextUrl.searchParams.get('visit');
  if (moving) await ownVisit(session, moving);
  const now = new Date();
  return freeDays(await availability(objectId((await params).id, 'doctor'), now, moving ?? undefined), now);
});
