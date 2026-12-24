import { ClinicalNote } from '@/lib/models/ClinicalNote';
import { objectId, readBody, route } from '@/lib/server/http';
import { notify } from '@/lib/server/notify';
import { requireSession } from '@/lib/server/session';
import { readNote, requirePatientOf } from '@/lib/server/visits';

/** A note written outside a visit. Summaries of a visit go through /api/appointments/[id]. */
export const POST = route(async (request) => {
  const session = await requireSession('doctor');
  const body = await readBody(request);
  const patient = objectId(body.patientId, 'patient');
  await requirePatientOf(session, patient);
  await ClinicalNote.create({ ...readNote(body.summary), doctor: session.id, patient });
  await notify(patient, 'records', { title: 'New note', message: `Dr. ${session.last} added a note.`, link: `/records?for=${patient}` });
});
