import { Prescription } from '@/lib/models/Prescription';
import { HttpError, objectId, readBody, route } from '@/lib/server/http';
import { notify } from '@/lib/server/notify';
import { requireSession } from '@/lib/server/session';
import { checkAllergies, readMedicines, requirePatientOf } from '@/lib/server/visits';

/** A prescription written outside a visit. */
export const POST = route(async (request) => {
  const session = await requireSession('doctor');
  const body = await readBody(request);
  const patient = objectId(body.patientId, 'patient');
  await requirePatientOf(session, patient);
  const medications = await checkAllergies(patient, readMedicines(body.medicines), body.allergyChecked);
  if (!medications.length) throw new HttpError(400, 'Add at least one medicine.');
  await Prescription.create({ medications, doctor: session.id, patient });
  await notify(patient, 'records', { title: 'New prescription', message: `Dr. ${session.last} added a prescription.`, link: `/records/medicines?for=${patient}` });
});
