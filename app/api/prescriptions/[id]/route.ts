import { Doctor } from '@/lib/models/Doctor';
import { Patient } from '@/lib/models/Patient';
import { Prescription } from '@/lib/models/Prescription';
import { peopleOf } from '@/lib/server/family';
import { HttpError, objectId, route, type WithId } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';
import { person, type UserRow } from '@/lib/server/shape';
import { patientRecords } from '@/lib/server/visits';

/** One prescription for printing, with what a paper one carries. */
export const GET = route<WithId>(async (_request, { params }) => {
  const session = await requireSession('patient'), _id = objectId((await params).id, 'prescription');
  const row = await Prescription.findOne({ _id, patient: { $in: await peopleOf(session) } }).select('patient doctor').lean<{ patient: unknown; doctor: unknown }>();
  if (!row) throw new HttpError(404, 'We couldn’t find that prescription.');
  const [{ prescriptions }, patient, doctor] = await Promise.all([patientRecords(String(row.patient), { _id }), Patient.findById(row.patient).select('firstname lastname profileImage face dateOfBirth').lean<UserRow>(), Doctor.findById(row.doctor).select('licenseNumber closedAt').lean<UserRow>()]);
  return { prescription: prescriptions[0], patient: { ...person(patient), birthday: patient?.dateOfBirth?.toISOString().slice(0, 10) ?? null }, license: doctor && !doctor.closedAt ? doctor.licenseNumber : '' };
});
