// Taking your data with you, and deleting it.
import { randomBytes } from 'node:crypto';
import { AIConversation } from '@/lib/models/AIConversation';
import { Appointment } from '@/lib/models/Appointment';
import { ClinicalNote } from '@/lib/models/ClinicalNote';
import { ConsultationMessage } from '@/lib/models/ConsultationMessage';
import { Doctor } from '@/lib/models/Doctor';
import { Dose } from '@/lib/models/Dose';
import { NoteTemplate } from '@/lib/models/NoteTemplate';
import { Notification } from '@/lib/models/Notification';
import { Opening } from '@/lib/models/Opening';
import { Patient } from '@/lib/models/Patient';
import { PatientFileItem } from '@/lib/models/PatientFileItem';
import { Prescription } from '@/lib/models/Prescription';
import { PrivateNote } from '@/lib/models/PrivateNote';
import { Rating } from '@/lib/models/Rating';
import { Referral } from '@/lib/models/Referral';
import { Refill } from '@/lib/models/Refill';
import { User } from '@/lib/models/User';
import { Wait } from '@/lib/models/Wait';
import { settingsOf } from '@/lib/settings';
import { dayKey } from '@/lib/time';
import { deleteFilesOf, listFiles, readBytes } from './documents';
import { peopleOf } from './family';
import { listMedicines } from './medicines';
import { listOpened } from './opened';
import { endAllSessions, type Session } from './session';
import type { UserRow } from './shape';
import { dropTokens } from './tokens';
import { cancelAhead, listVisits, patientRecords } from './visits';
import { zip, type Entry } from './zip';

/** Everything stored about one patient, whether they have a login or are someone's family. */
export async function removePatient(id: string, name: string) {
  await cancelAhead('patient', id, `${name} is no longer on LinKod, so the visit is cancelled.`);
  const visits = await Appointment.find({ patient: id }).distinct('_id');
  await Promise.all([
    ClinicalNote.deleteMany({ patient: id }), Prescription.deleteMany({ patient: id }), Rating.deleteMany({ patient: id }), Dose.deleteMany({ patient: id }), Refill.deleteMany({ patient: id }),
    Referral.deleteMany({ patient: id }), Opening.deleteMany({ patient: id }), Wait.deleteMany({ patient: id }), PrivateNote.deleteMany({ patient: id }),
    ConsultationMessage.deleteMany({ appointment: { $in: visits } }), Notification.deleteMany({ user: id }), AIConversation.deleteMany({ patient: id }), deleteFilesOf(id),
  ]);
  await Appointment.deleteMany({ patient: id });
  await User.deleteOne({ _id: id });
}
export async function closeAccount(session: Session) {
  const { id } = session;
  await endAllSessions(id); await dropTokens(id);
  if (session.role === 'patient') {
    for (const person of await Patient.find({ guardian: id }).select('firstname lastname').lean<UserRow[]>()) await removePatient(String(person._id), `${person.firstname} ${person.lastname}`);
    return removePatient(id, `${session.first} ${session.last}`);
  }
  await cancelAhead('doctor', id, `Dr. ${session.last} closed their account, so the visit is cancelled.`);
  // Patients keep their medical records, so the doctor's name stays on them. Nothing else does.
  await Promise.all([
    Notification.deleteMany({ user: id }), NoteTemplate.deleteMany({ doctor: id }), PrivateNote.deleteMany({ doctor: id }), Wait.deleteMany({ doctor: id }), Referral.deleteMany({ to: id, status: 'sent' }),
    PatientFileItem.updateMany({ 'sharedWith.doctor': id }, { $pull: { sharedWith: { doctor: id } } }), Refill.updateMany({ doctor: id, status: 'waiting' }, { $set: { status: 'declined', answer: 'This doctor closed their account.' } }),
  ]);
  await Doctor.updateOne({ _id: id }, { $set: {
    closedAt: new Date(), email: `${id}@closed.invalid`, phoneNumber: `closed-${id}`, licenseNumber: `closed-${id}`, password: randomBytes(32).toString('hex'), emailConfirmedAt: null,
    profileImage: null, bio: '', availableSlots: [], blockedDates: [], languages: [], fee: null, licenseExpires: null, approval: 'declined', approvalNote: '', approvalLog: [],
  }, $unset: { prefs: 1, twoStep: 1, recoveryCodes: 1 } });
}

const README = `This is everything LinKod keeps that belongs to you.

linkod.json holds your details, settings, visits, notes, prescriptions, doses, chats, ratings and who opened your file.
The documents folder holds each file as it was uploaded.

Two things are not in here: your password, which LinKod only keeps scrambled, and the private working notes a doctor may keep for themselves.
`;
async function patientData(session: Session, id: string) {
  const row = (await Patient.findById(id).lean<UserRow>())!;
  const visits = await listVisits(session, { patient: id }), records = await patientRecords(id);
  const [medicines, doses, ratings, chats, medai, documents, opened] = await Promise.all([
    listMedicines(id), Dose.find({ patient: id }).select('-_id medicine date slot takenAt').lean(), Rating.find({ patient: id }).select('-_id appointment stars reason createdAt').lean(),
    ConsultationMessage.find({ appointment: { $in: visits.map((visit) => visit.id) } }).select('-_id appointment senderRole message fileName createdAt').sort({ createdAt: 1 }).lean(),
    AIConversation.find({ patient: id }).select('-_id title messages.role messages.content messages.timestamp').lean(), listFiles(id), listOpened(id),
  ]);
  return {
    details: { first: row.firstname, last: row.lastname, relation: row.relation ?? undefined, email: row.guardian ? undefined : row.email, phone: row.guardian ? undefined : row.phoneNumber, birthday: row.dateOfBirth?.toISOString().slice(0, 10), gender: row.gender, area: row.area,
      height: row.height, weight: row.weight, bloodType: row.bloodType, allergies: row.allergies, conditions: row.medicalHistory },
    visits: visits.map(({ id: visitId, date, startTime, endTime, status, type, reason, note, doctor, fee }) => ({ id: visitId, date, startTime, endTime, status, type, reason, note, doctor: `Dr. ${doctor.first} ${doctor.last}, ${doctor.specialty}`, fee })),
    notes: records.notes.map(({ doctor, ...note }) => ({ ...note, doctor: `Dr. ${doctor.first} ${doctor.last}` })), prescriptions: records.prescriptions.map(({ doctor, ...item }) => ({ ...item, doctor: `Dr. ${doctor.first} ${doctor.last}` })),
    medicines: medicines.map(({ id: medicine, name, dosage, parts, remind, ended }) => ({ id: medicine, name, dosage, takenAt: parts, remind, ended })), doses, ratings, visitChats: chats, medai, documents: documents.map(({ name, kind, size, added, from, sharedWith }) => ({ name, kind, size, added, from, sharedWith: sharedWith.map(({ doctor }) => `Dr. ${doctor.first} ${doctor.last}`) })), whoOpened: opened,
  };
}
const json = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2));

/** A ZIP with everything of the patient and their family. A doctor's holds their own account only, never anything about a patient. */
export async function downloadData(session: Session) {
  const entries: Entry[] = [], made = new Date().toISOString();
  if (session.role === 'patient') {
    const people = await peopleOf(session), me = (await User.findById(session.id).lean<UserRow>())!;
    entries.push({ name: 'read-me.txt', load: async () => Buffer.from(README) });
    entries.push({ name: 'linkod.json', load: async () => json({ made, settings: settingsOf('patient', me.prefs), you: await patientData(session, people[0]), family: await Promise.all(people.slice(1).map((id) => patientData(session, id))) }) });
    const files = await PatientFileItem.find({ patient: { $in: people } }).lean<{ name: string; kind: string; file: Parameters<typeof readBytes>[0] }[]>();
    files.forEach((file, i) => entries.push({ name: `documents/${String(i + 1).padStart(2, '0')} ${file.name.replace(/\.(pdf|jpe?g|png|webp)$/i, '').replace(/[<>:"|?*]/g, '')}.${file.kind === 'jpeg' ? 'jpg' : file.kind}`, load: () => readBytes(file.file).catch(() => Buffer.alloc(0)) }));
  } else {
    const row = (await Doctor.findById(session.id).lean<UserRow>())!;
    const [templates, ratings] = await Promise.all([NoteTemplate.find({ doctor: session.id }).select('-_id name complaint findings diagnosis advice').lean(), Rating.find({ doctor: session.id }).select('-_id stars reason shown createdAt').lean<{ stars: number; reason: string; shown?: boolean; createdAt: Date }[]>()]);
    entries.push({ name: 'linkod.json', load: async () => json({ made, details: { first: row.firstname, last: row.lastname, email: row.email, phone: row.phoneNumber, specialty: row.specialty, license: row.licenseNumber, licenseExpires: row.licenseExpires, years: row.experience, bio: row.bio, treats: row.expertiseTags, languages: row.languages, fee: row.fee, area: row.location?.barangay, hours: row.availableSlots, timeOff: row.blockedDates, approval: row.approval }, settings: settingsOf('doctor', row.prefs), templates, ratings: ratings.map(({ stars, reason, shown, createdAt }) => ({ stars, createdAt, ...(shown ? { reason } : {}) })) }) });
  }
  const parts = zip(entries);
  const stream = new ReadableStream<Uint8Array>({ async pull(controller) { const { value, done } = await parts.next(); if (done) controller.close(); else controller.enqueue(value); } });
  return new Response(stream, { headers: { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="linkod-${dayKey(new Date())}.zip"`, 'Cache-Control': 'private, no-store' } });
}
