import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { Appointment } from '@/lib/models/Appointment';
import { ClinicalNote } from '@/lib/models/ClinicalNote';
import { Patient } from '@/lib/models/Patient';
import { Prescription } from '@/lib/models/Prescription';
import { Referral } from '@/lib/models/Referral';
import { Wait } from '@/lib/models/Wait';
import { isFree, SLOT_MINUTES, type Slot, type Taken } from '@/lib/slots';
import { addDays, at, dayKey, dayText, fromMinutes, isDayKey, isTime, startOfDay, timeText, toMinutes } from '@/lib/time';
import { allergyMatches } from '@/lib/medicines';
import { UNDO_MINUTES, visitState } from '@/lib/visits';
import { subject, visitsOf } from './family';
import { HttpError, objectId, text } from './http';
import { notify } from './notify';
import type { Session } from './session';
import { note, prescription, visit, withDoctor, withPatient, type VisitRow } from './shape';
import { ACTIVE, availability, takenTimes } from './times';
import { checkWaits } from './waitlist';

type Body = Record<string, unknown>;

export async function summariesFor(ids: unknown[]) {
  return new Set((await ClinicalNote.find({ appointment: { $in: ids } }).distinct('appointment')).map(String));
}
/** Only visits this person is part of. Everything that reads visits goes through here. */
export async function listVisits(session: Session, extra: Record<string, unknown> = {}) {
  const rows = await Appointment.find({ ...(await visitsOf(session)), ...extra }).select('+room')
    .populate([withDoctor, withPatient]).sort({ scheduledDate: 1, startTime: 1 }).lean<VisitRow[]>();
  const summaries = await summariesFor(rows.map((row) => row._id));
  return rows.map((row) => visit(row, session.id, summaries));
}
export async function ownVisit(session: Session, id: string): Promise<VisitRow> {
  const row = await Appointment.findOne({ _id: objectId(id, 'visit'), ...(await visitsOf(session)) }).select('+room')
    .populate([withDoctor, withPatient]).lean<VisitRow>();
  if (!row) throw new HttpError(404, 'We couldn’t find that visit.');
  return row;
}
export const showVisit = async (session: Session, id: string) => visit(await ownVisit(session, id), session.id, await summariesFor([id]));

/** A doctor may open a patient's file only while they share a visit that was not cancelled. */
export async function requirePatientOf(doctor: Session, patientId: string) {
  objectId(patientId, 'patient');
  if (!(await Appointment.exists({ doctor: doctor.id, patient: patientId, status: { $ne: 'cancelled' } }))) throw new HttpError(404, 'We couldn’t find that patient.');
}

const overlaps = (taken: Taken[], slot: Slot) => taken.some((visit) => visit.date === slot.date &&
  Math.abs(toMinutes(visit.startTime) - toMinutes(slot.startTime)) < SLOT_MINUTES);
export function readSlot(body: Body): Slot {
  if (!isDayKey(body.date) || !isTime(body.startTime)) throw new HttpError(400, 'Pick a day and a time.');
  return { date: body.date, startTime: body.startTime };
}
async function claim(doctorId: string, patientId: string, slot: Slot, now: Date, except?: string) {
  const open = await availability(doctorId, now, except);
  if (!isFree(open, slot, now)) throw new HttpError(409, 'That time is no longer free. Pick another one.');
  if (overlaps(await takenTimes({ patient: patientId }, dayKey(now), except), slot)) throw new HttpError(409, 'There is already another visit at that time.');
  const stamp = `${slot.date}|${slot.startTime}`;
  return { doctor: open.doctor, time: {
    scheduledDate: startOfDay(slot.date), startTime: slot.startTime, endTime: fromMinutes(toMinutes(slot.startTime) + SLOT_MINUTES),
    doctorSlot: `${doctorId}|${stamp}`, patientSlot: `${patientId}|${stamp}`, timeSetAt: now,
  } };
}
/** Two people can pass the check above in the same instant. The unique index lets only one of them through. */
async function saving<T>(work: Promise<T>): Promise<T> {
  try { return await work; } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new HttpError(409, 'Someone just took that time. Pick another one.');
    throw error;
  }
}
const when = (slot: Slot) => `${dayText(slot.date)} at ${timeText(slot.startTime)}`;

const tell = (user: unknown, title: string, message: string, link: string) => notify(user, 'visits', { title, message, link });
const name = (who: { first: string; last: string }) => `${who.first} ${who.last}`;

export async function bookVisit(session: Session, body: Body) {
  const now = new Date();
  const slot = readSlot(body);
  const doctorId = objectId(body.doctorId, 'doctor');
  const patientId = await subject(session, body.for);
  if (body.type !== 'video' && body.type !== 'live_chat') throw new HttpError(400, 'Choose a video call or a chat.');
  const reason = text(body, 'reason', 'The reason for your visit', { max: 500 });
  const { doctor, time } = await claim(doctorId, patientId, slot, now);
  if (doctor.offers?.length && !doctor.offers.includes(body.type)) throw new HttpError(409, `Dr. ${doctor.lastname} only offers ${body.type === 'video' ? 'chat' : 'video call'} visits right now.`);
  const created = await saving(Appointment.create({ ...time, doctor: doctorId, patient: patientId, type: body.type, reason, fee: doctor.fee ?? null, room: `linkod-${randomUUID()}` }));
  const id = String(created._id), shown = await showVisit(session, id);
  await Promise.all([
    tell(session.id, 'Visit booked', `${shown.own ? 'You’re' : `${shown.patient.first} is`} seeing Dr. ${shown.doctor.last} on ${when(slot)}.`, '/appointments'),
    tell(doctorId, 'New visit', `${name(shown.patient)} booked ${when(slot)}.`, `/consultations/${id}`),
    Wait.deleteOne({ doctor: doctorId, patient: patientId, date: slot.date }),
    Referral.updateMany({ patient: patientId, to: doctorId, status: 'sent' }, { $set: { status: 'booked', visit: id } }),
  ]);
  await checkWaits(doctorId, [slot.date]);
  return shown;
}

export async function changeVisit(session: Session, id: string, body: Body) {
  const now = new Date();
  const row = await ownVisit(session, id);
  const current = visit(row, session.id, new Set());
  const state = visitState(current, now);
  const doctorId = current.doctor.id, patientId = current.patient.id;
  const isDoctor = session.role === 'doctor', other = isDoctor ? patientId : doctorId, page = isDoctor ? '/appointments' : `/consultations/${id}`;
  const me = isDoctor ? `Dr. ${session.last}` : name(session);
  const whose = current.patient.id && row.patient?.guardian ? `${current.patient.first}’s` : isDoctor ? 'your' : 'the';
  const doctorOnly = () => { if (!isDoctor) throw new HttpError(403, 'Only the doctor can do that.'); };
  const open = () => { if (state !== 'upcoming' && state !== 'waiting') throw new HttpError(409, 'This visit can no longer be changed.'); };
  // The status in the filter means a change made a moment ago by the other person is never overwritten.
  const save = async (change: Record<string, unknown>) => {
    const result = await saving(Appointment.updateOne({ _id: id, status: row.status }, change));
    if (!result.matchedCount) throw new HttpError(409, 'This visit just changed. Refresh and try again.');
  };

  switch (body.action) {
    case 'note':
      if (isDoctor) throw new HttpError(403, 'Only the patient can add this note.');
      open();
      await save({ $set: { notes: text(body, 'note', 'Your note', { max: 1000, optional: true }) } });
      break;
    case 'reschedule': {
      open();
      const slot = readSlot(body);
      await save({ $set: { ...(await claim(doctorId, patientId, slot, now, id)).time, status: 'scheduled' } });
      await tell(other, 'Visit moved', `${me} moved ${whose} visit to ${when(slot)}.`, page);
      await checkWaits(doctorId, [current.date, slot.date]);
      break;
    }
    case 'cancel':
      open();
      await save({ $set: { status: 'cancelled', cancelledAt: now, cancelledBy: session.id }, $unset: { doctorSlot: 1, patientSlot: 1 } });
      await tell(other, 'Visit cancelled', `${me} cancelled ${whose} visit on ${when(current)}.`, isDoctor ? page : '/schedule');
      await checkWaits(doctorId, [current.date]);
      break;
    case 'restore':
      if (!current.undoUntil || new Date(current.undoUntil) < now) throw new HttpError(409, `A cancelled visit can be brought back for ${UNDO_MINUTES} minutes. Book a new time instead.`);
      await save({ $set: { ...(await claim(doctorId, patientId, current, now, id)).time, status: 'scheduled' }, $unset: { cancelledAt: 1, cancelledBy: 1 } });
      await tell(other, 'Visit is back on', `${me} kept ${whose} visit on ${when(current)}.`, page);
      await checkWaits(doctorId, [current.date]);
      break;
    case 'start':
      doctorOnly();
      if (state === 'live') break;
      if (state !== 'waiting') throw new HttpError(409, state === 'upcoming' ? 'You can start 10 minutes before the visit.' : 'The time for this visit has passed.');
      await save({ $set: { status: 'in_progress', room: row.room ?? `linkod-${randomUUID()}` } });
      await tell(patientId, 'Your doctor is ready', `Dr. ${session.last} has started ${whose} visit. You can join now.`, `/consultations/${id}`);
      break;
    case 'finish':
      doctorOnly();
      if (row.status !== 'in_progress') throw new HttpError(409, 'This visit has not started.');
      if (body.summary) await writeSummary(session, patientId, body, id);
      await save({ $set: { status: 'completed' } });
      await tell(patientId, 'Visit finished', body.summary ? `Dr. ${session.last}’s notes are in ${whose} records.` : `Dr. ${session.last} will add notes to ${whose} records.`, `/records/${id}`);
      break;
    case 'summary':
      doctorOnly();
      if (state !== 'finished') throw new HttpError(409, 'Write the summary after the visit.');
      await writeSummary(session, patientId, body, id);
      if (row.status !== 'completed') await save({ $set: { status: 'completed' } });
      await notify(patientId, 'records', { title: 'The visit summary is ready', message: `Dr. ${session.last}’s notes are in ${whose} records.`, link: `/records/${id}` });
      break;
    default:
      throw new HttpError(400, 'The request was not valid.');
  }
  return showVisit(session, id);
}

/** Cancels everything ahead for one person and tells the people they were meeting. */
export async function cancelAhead(role: 'patient' | 'doctor', id: string, message: string) {
  const ahead = { [role]: id, status: { $in: ACTIVE }, scheduledDate: { $gte: startOfDay(dayKey(new Date())) } };
  const rows = await Appointment.find(ahead).select('doctor patient scheduledDate').lean<{ doctor: unknown; patient: unknown; scheduledDate: Date }[]>();
  await Appointment.updateMany(ahead, { $set: { status: 'cancelled', cancelledAt: new Date(0) }, $unset: { doctorSlot: 1, patientSlot: 1 } });
  const others = new Set(rows.map((row) => String(role === 'patient' ? row.doctor : row.patient)));
  await Promise.all([...others].map((other) => tell(other, 'Visit cancelled', message, role === 'patient' ? '/schedule' : '/appointments')));
  if (role === 'patient') for (const row of rows) await checkWaits(String(row.doctor), [dayKey(row.scheduledDate)]);
}

export function readNote(value: unknown) {
  if (!value || typeof value !== 'object') throw new HttpError(400, 'The summary is missing.');
  const body = value as Body;
  const followUp = body.followUp || null;
  if (followUp && (!isDayKey(followUp) || followUp < dayKey(new Date()) || followUp > addDays(dayKey(new Date()), 730))) throw new HttpError(400, 'Pick a follow-up date in the future.');
  return {
    chiefComplaint: text(body, 'complaint', 'Chief complaint'), clinicalFindings: text(body, 'findings', 'Findings'),
    diagnosis: text(body, 'diagnosis', 'Diagnosis'), recommendations: text(body, 'advice', 'Recommendations'),
    ...(followUp ? { followUpDate: startOfDay(followUp as string) } : {}),
  };
}
export function readMedicines(value: unknown) {
  if (!Array.isArray(value) || value.length > 20) throw new HttpError(400, 'The prescription is not valid.');
  return value.map((item) => {
    const body = (item ?? {}) as Body;
    return {
      name: text(body, 'name', 'The medicine name', { max: 120 }), dosage: text(body, 'dosage', 'The dosage', { max: 120 }),
      frequency: text(body, 'frequency', 'How often to take it', { max: 120 }), duration: text(body, 'duration', 'How long to take it', { max: 120 }),
      instructions: text(body, 'instructions', 'Instructions', { max: 500, optional: true }),
    };
  });
}
/** Stops a prescription that shares a word with a listed allergy, until the doctor says they checked it. */
export async function checkAllergies(patientId: string, medicines: ReturnType<typeof readMedicines>, checked: unknown) {
  const { allergies = [] } = await Patient.findById(patientId).select('allergies').lean<{ allergies?: string[] }>() ?? {};
  return medicines.map((medicine) => {
    const found = allergyMatches(medicine.name, allergies);
    if (found.length && checked !== true) throw new HttpError(409, `${medicine.name} matches a listed allergy: ${found.join(', ')}. Change it, or tick the box to say you checked.`);
    return { ...medicine, allergyChecked: found.length > 0 };
  });
}
async function writeSummary(session: Session, patientId: string, body: Body, appointment: string) {
  const summary = readNote(body.summary);
  const medications = body.medicines ? await checkAllergies(patientId, readMedicines(body.medicines), body.allergyChecked) : [];
  if (await ClinicalNote.exists({ appointment })) throw new HttpError(409, 'This visit already has a summary.');
  const owner = { appointment, doctor: session.id, patient: patientId };
  await ClinicalNote.create({ ...owner, ...summary });
  if (medications.length) await Prescription.create({ ...owner, medications });
}

export async function patientRecords(patientId: string, extra: Record<string, unknown> = {}) {
  const query = { ...extra, patient: new mongoose.Types.ObjectId(patientId) };
  const [notes, prescriptions] = await Promise.all([
    ClinicalNote.find(query).populate(withDoctor).sort({ createdAt: -1 }).lean<Parameters<typeof note>[0][]>(),
    Prescription.find(query).populate(withDoctor).sort({ issuedDate: -1 }).lean<Parameters<typeof prescription>[0][]>(),
  ]);
  return { notes: notes.map(note), prescriptions: prescriptions.map(prescription) };
}
export const visitStart = (row: VisitRow) => at(dayKey(row.scheduledDate), row.startTime);
