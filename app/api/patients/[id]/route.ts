import { Patient } from '@/lib/models/Patient';
import { HttpError, route, type WithId } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';
import { person, type UserRow } from '@/lib/server/shape';
import { listVisits, patientRecords, requirePatientOf } from '@/lib/server/visits';
import type { PatientFile } from '@/lib/types';

export const GET = route<WithId>(async (_request, { params }): Promise<PatientFile> => {
  const session = await requireSession('doctor');
  const { id } = await params;
  await requirePatientOf(session, id);
  const [row, visits, records] = await Promise.all([Patient.findById(id).select('-password').lean<UserRow>(), listVisits(session, { patient: id }), patientRecords(id)]);
  if (!row) throw new HttpError(404, 'We couldn’t find that patient.');
  return {
    ...person(row), email: row.email, phone: row.phoneNumber, birthday: row.dateOfBirth?.toISOString().slice(0, 10) ?? null, gender: row.gender ?? '',
    height: row.height ?? null, weight: row.weight ?? null, bloodType: row.bloodType ?? null, allergies: row.allergies ?? [], conditions: row.medicalHistory ?? [], visits, ...records,
  };
});
