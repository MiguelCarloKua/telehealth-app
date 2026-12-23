import { Appointment } from '@/lib/models/Appointment';
import { Patient } from '@/lib/models/Patient';
import { route } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';
import { person, type UserRow } from '@/lib/server/shape';

export const GET = route(async () => {
  const session = await requireSession('doctor');
  const ids = await Appointment.find({ doctor: session.id, status: { $ne: 'cancelled' } }).distinct('patient');
  const rows = await Patient.find({ _id: { $in: ids } }).select('firstname lastname email profileImage face').sort({ firstname: 1 }).lean<UserRow[]>();
  return rows.map((row) => ({ ...person(row), email: row.email }));
});
