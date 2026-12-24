import { Doctor } from '@/lib/models/Doctor';
import { Patient } from '@/lib/models/Patient';
import { HttpError, objectId, route, type WithId } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';
import { listed } from '@/lib/server/times';

export const PUT = route<WithId>(async (_request, { params }) => {
  const session = await requireSession('patient'), doctor = objectId((await params).id, 'doctor');
  if (!(await Doctor.exists({ _id: doctor, ...listed(new Date()) }))) throw new HttpError(404, 'We couldn’t find that doctor.');
  await Patient.updateOne({ _id: session.id }, { $addToSet: { savedDoctors: doctor } });
});
export const DELETE = route<WithId>(async (_request, { params }) => {
  const session = await requireSession('patient');
  await Patient.updateOne({ _id: session.id }, { $pull: { savedDoctors: objectId((await params).id, 'doctor') } });
});
