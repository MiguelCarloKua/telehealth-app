// A family member is a patient row without a login. Every rule that says "your own" uses the people listed here.
import { Patient } from '@/lib/models/Patient';
import { settingsOf, type Privacy } from '@/lib/settings';
import { HttpError, objectId } from './http';
import type { Session } from './session';
import type { UserRow } from './shape';

/** The patient and everyone they look after. */
export async function peopleOf(session: Session): Promise<string[]> {
  if (session.role !== 'patient') return [];
  return [session.id, ...(await Patient.find({ guardian: session.id }).distinct('_id')).map(String)];
}
/** Whose record this is about: the patient, or someone they look after. Anyone else is refused. */
export async function subject(session: Session, id: unknown): Promise<string> {
  if (id === undefined || id === null || id === '' || id === session.id) return session.id;
  const person = objectId(id, 'person');
  if (!(await Patient.exists({ _id: person, guardian: session.id }))) throw new HttpError(404, 'We couldn’t find that person in your family.');
  return person;
}
/** Visits this person is part of, as a database filter. */
export const visitsOf = async (session: Session) => (session.role === 'patient' ? { patient: { $in: await peopleOf(session) } } : { doctor: session.id });

/** Who answers for a patient: themselves, or the person who looks after them. */
export async function guardianOf(row: UserRow): Promise<UserRow> {
  return row.guardian ? await Patient.findById(row.guardian).select('firstname lastname email phoneNumber prefs').lean<UserRow>() ?? row : row;
}
export const privacyOf = async (row: UserRow): Promise<Privacy> => settingsOf('patient', (await guardianOf(row)).prefs).privacy;
