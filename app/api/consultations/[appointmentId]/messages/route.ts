import { ConsultationMessage } from '@/lib/models/ConsultationMessage';
import { PatientFileItem } from '@/lib/models/PatientFileItem';
import type { FileKind } from '@/lib/files';
import { guardianOf } from '@/lib/server/family';
import { HttpError, readBody, route, text } from '@/lib/server/http';
import { limit } from '@/lib/server/limit';
import { requireSession } from '@/lib/server/session';
import { ownVisit } from '@/lib/server/visits';
import type { ChatMessage } from '@/lib/types';

type Context = { params: Promise<{ appointmentId: string }> };
interface Row { _id: unknown; senderRole: 'patient' | 'doctor'; message: string; createdAt: Date; file?: { toString(): string } | null; fileName?: string }

export const GET = route<Context>(async (_request, { params }) => {
  const session = await requireSession();
  const visit = await ownVisit(session, (await params).appointmentId);
  const rows = await ConsultationMessage.find({ appointment: visit._id }).sort({ createdAt: 1 }).lean<Row[]>();
  // A file the patient deleted, or no longer shares with this doctor, stays in the chat only as a name.
  const files = new Map((await PatientFileItem.find({ _id: { $in: rows.map(({ file }) => file).filter(Boolean) }, ...(session.role === 'doctor' ? { 'sharedWith.doctor': session.id } : {}) }).select('kind').lean<{ _id: unknown; kind: FileKind }[]>()).map((file) => [String(file._id), file.kind]));
  const patient = visit.patient?.guardian ? `${(await guardianOf(visit.patient)).firstname}, for ${visit.patient.firstname}` : visit.patient?.firstname ?? '';
  return rows.map((row): ChatMessage => ({
    id: String(row._id), mine: row.senderRole === session.role, text: row.message, sent: row.createdAt.toISOString(),
    name: row.senderRole === 'doctor' ? `Dr. ${visit.doctor?.lastname ?? ''}` : patient,
    file: row.file ? { id: String(row.file), name: row.fileName || 'File', kind: files.get(String(row.file)) ?? 'pdf', gone: !files.has(String(row.file)) } : null,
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
