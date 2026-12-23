import { Notification } from '@/lib/models/Notification';
import { Prescription } from '@/lib/models/Prescription';
import { HttpError, objectId, readBody, route } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';
import { readMedicines, requirePatientOf } from '@/lib/server/visits';

/** A prescription written outside a visit. */
export const POST = route(async (request) => {
  const session = await requireSession('doctor');
  const body = await readBody(request);
  const patient = objectId(body.patientId, 'patient');
  await requirePatientOf(session, patient);
  const medications = readMedicines(body.medicines);
  if (!medications.length) throw new HttpError(400, 'Add at least one medicine.');
  await Prescription.create({ medications, doctor: session.id, patient });
  await Notification.create({ user: patient, title: 'New prescription', message: `Dr. ${session.last} added a prescription to your records.`, type: 'prescription' });
});
