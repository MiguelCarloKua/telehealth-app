import { ConsultationMessage } from '@/lib/models/ConsultationMessage';
import { addChatFile } from '@/lib/server/documents';
import { HttpError, route } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';
import { ownVisit } from '@/lib/server/visits';

/** Sends a photo or file in the visit's chat. */
export const POST = route<{ params: Promise<{ appointmentId: string }> }>(async (request, { params }) => {
  const session = await requireSession(), visit = await ownVisit(session, (await params).appointmentId);
  if (visit.status !== 'in_progress' || !visit.patient || !visit.doctor) throw new HttpError(409, 'You can send files once the doctor has started the visit.');
  const file = await addChatFile(session, String(visit._id), String(visit.patient._id), String(visit.doctor._id), request);
  await ConsultationMessage.create({ appointment: visit._id, sender: session.id, senderRole: session.role, file: file._id, fileName: file.name });
});
