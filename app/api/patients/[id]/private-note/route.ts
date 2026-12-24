import { PrivateNote } from '@/lib/models/PrivateNote';
import { readBody, route, text, type WithId } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';
import { requirePatientOf } from '@/lib/server/visits';

/** Only for the doctor who wrote it. No patient route reads this collection. */
export const GET = route<WithId>(async (_request, { params }) => {
  const session = await requireSession('doctor'), { id } = await params;
  await requirePatientOf(session, id);
  const row = await PrivateNote.findOne({ doctor: session.id, patient: id }).lean<{ text: string; updatedAt: Date }>();
  return { text: row?.text ?? '', saved: row?.updatedAt.toISOString() ?? null };
});
export const PUT = route<WithId>(async (request, { params }) => {
  const session = await requireSession('doctor'), { id } = await params, note = text(await readBody(request), 'text', 'Your note', { max: 4000, optional: true });
  await requirePatientOf(session, id);
  if (note) await PrivateNote.updateOne({ doctor: session.id, patient: id }, { $set: { text: note } }, { upsert: true });
  else await PrivateNote.deleteOne({ doctor: session.id, patient: id });
  return { text: note, saved: note ? new Date().toISOString() : null };
});
