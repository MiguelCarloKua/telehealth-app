import { calendarFile } from '@/lib/calendar';
import { HttpError, route, type WithId } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';
import { showVisit } from '@/lib/server/visits';

/** The visit as a calendar file. It leaves out the reason, because calendars are often shared. */
export const GET = route<WithId>(async (_request, { params }) => {
  const session = await requireSession(), visit = await showVisit(session, (await params).id);
  if (visit.status === 'cancelled') throw new HttpError(409, 'This visit was cancelled.');
  const other = session.role === 'doctor' ? `${visit.patient.first} ${visit.patient.last}` : `Dr. ${visit.doctor.last}${visit.own ? '' : ` for ${visit.patient.first}`}`;
  const file = calendarFile({ ...visit, title: `Visit with ${other}`, details: `${visit.type === 'video' ? 'Video call' : 'Chat'} on LinKod. You can join 10 minutes before.` }, new Date());
  return new Response(file, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="linkod-visit.ics"', 'Cache-Control': 'private, no-store' } });
});
