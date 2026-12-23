import { ConsultationMessage } from '@/lib/models/ConsultationMessage';
import { HttpError, readBody, route, text } from '@/lib/server/http';
import { limit } from '@/lib/server/limit';
import { requireSession } from '@/lib/server/session';
import { ownVisit } from '@/lib/server/visits';
import type { ChatMessage } from '@/lib/types';

type Context = { params: Promise<{ appointmentId: string }> };
interface Row { _id: unknown; senderRole: 'patient' | 'doctor'; message: string; createdAt: Date }

export const GET = route<Context>(async (_request, { params }) => {
  const session = await requireSession();
  const visit = await ownVisit(session, (await params).appointmentId);
  const rows = await ConsultationMessage.find({ appointment: visit._id }).sort({ createdAt: 1 }).lean<Row[]>();
  return rows.map((row): ChatMessage => ({
    id: String(row._id), mine: row.senderRole === session.role, text: row.message, sent: row.createdAt.toISOString(),
    name: row.senderRole === 'doctor' ? `Dr. ${visit.doctor?.lastname ?? ''}` : visit.patient?.firstname ?? '',
  }));
});
/** The sender always comes from the login, never from the request. */
export const POST = route<Context>(async (request, { params }) => {
  const session = await requireSession();
  const visit = await ownVisit(session, (await params).appointmentId);
  if (visit.status !== 'in_progress') throw new HttpError(409, 'You can chat once the doctor has started the visit.');
  await limit(`chat|${session.id}`, 60, 1, 'You’re sending messages very fast. Wait a minute.');
  await ConsultationMessage.create({ appointment: visit._id, sender: session.id, senderRole: session.role, message: text(await readBody(request), 'message', 'Your message') });
});
