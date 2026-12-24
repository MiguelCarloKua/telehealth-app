import { Patient } from '@/lib/models/Patient';
import { settingsOf } from '@/lib/settings';
import type { PatientFile, PatientGlance } from '@/lib/types';
import { showBasics } from './basics';
import { filesSharedWith } from './documents';
import { guardianOf, privacyOf } from './family';
import { HttpError } from './http';
import { takingNow } from './medicines';
import { logOpened } from './opened';
import { referredBy } from './referrals';
import type { Session } from './session';
import { person, type UserRow } from './shape';
import { listVisits, patientRecords, requirePatientOf } from './visits';

const RELATION = { child: 'their child', parent: 'their parent', other: 'their family' };
/** How a doctor can reach a patient, if the patient allows it. For family, that is whoever looks after them. */
export async function contactOf(row: UserRow) {
  const keeper = await guardianOf(row), shown = settingsOf('patient', keeper.prefs).privacy.contact;
  return { email: shown ? keeper.email : '', phone: shown ? keeper.phoneNumber : '', contact: row.guardian ? `${keeper.firstname} ${keeper.lastname} looks after ${RELATION[row.relation ?? 'other']}` : '' };
}
/** What a doctor may see, after checking they share a visit. Every opening is written down before anything is sent. */
export async function openPatient(session: Session, id: string, glance: boolean): Promise<PatientGlance | PatientFile> {
  await requirePatientOf(session, id);
  const row = await Patient.findById(id).select('-password').lean<UserRow>();
  if (!row) throw new HttpError(404, 'We couldn’t find that patient.');
  const all = (await privacyOf(row)).otherNotes;
  await logOpened(session, id, glance ? 'glance' : 'file');
  const [records, taking] = await Promise.all([patientRecords(id, all ? {} : { doctor: session.id }), takingNow(id)]);
  const last = records.notes[0], short: PatientGlance = { ...person(row), ...showBasics(row), taking, lastSeen: last ? { on: last.written, specialty: last.doctor.specialty } : null };
  if (glance) return short;
  const [visits, documents, referral, contact] = await Promise.all([listVisits(session, { patient: id }), filesSharedWith(session.id, id), referredBy(session, id), contactOf(row)]);
  return { ...short, ...contact, birthday: row.dateOfBirth?.toISOString().slice(0, 10) ?? null, gender: row.gender ?? '', visits, ...records, partial: !all, documents, referredBy: referral };
}
