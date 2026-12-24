import type mongoose from 'mongoose';
import { Doctor } from '@/lib/models/Doctor';
import { Dose } from '@/lib/models/Dose';
import { Patient } from '@/lib/models/Patient';
import { Prescription } from '@/lib/models/Prescription';
import { Refill } from '@/lib/models/Refill';
import { partsFor } from '@/lib/medicines';
import { PARTS, type Part } from '@/lib/settings';
import { addDays, dayKey, daysBetween, isDayKey } from '@/lib/time';
import type { CurrentMedicine, RefillItem } from '@/lib/types';
import { courseProgress } from '@/lib/visits';
import { peopleOf } from './family';
import { HttpError, objectId, text } from './http';
import { limit } from './limit';
import { notify } from './notify';
import type { Session } from './session';
import { doctorPerson, person, withDoctor, withPatient, type UserRow } from './shape';
import { listed } from './times';
import { checkAllergies, requirePatientOf } from './visits';

type Body = Record<string, unknown>;
interface MedicineRow { _id: mongoose.Types.ObjectId; name: string; dosage: string; frequency: string; duration: string; instructions?: string; parts?: Part[]; remind?: boolean; ended?: string | null; refilled?: boolean }
interface Row { _id: mongoose.Types.ObjectId; patient: mongoose.Types.ObjectId; doctor: UserRow | null; issuedDate: Date; status: string; medications: MedicineRow[] }
interface DoseRow { medicine: unknown; date: string; slot: string }

/** What a medicine looks like on a given day. Shared by the screens and the reminders. */
export function plan(row: Pick<Row, 'issuedDate' | 'status'>, medicine: MedicineRow, today: string) {
  const issued = dayKey(row.issuedDate), course = courseProgress(medicine.duration, issued, today);
  const guess = partsFor(medicine.frequency), parts = medicine.parts ?? guess;
  return { issued, course, parts, guessed: !medicine.parts, asNeeded: !parts.length && /need|prn/i.test(medicine.frequency), running: row.status === 'active' && !medicine.ended && !course?.over };
}

export async function listMedicines(patientId: string): Promise<CurrentMedicine[]> {
  const today = dayKey(new Date()), from = addDays(today, -6);
  const [rows, doses, refills] = await Promise.all([
    Prescription.find({ patient: patientId }).populate(withDoctor).sort({ issuedDate: -1 }).lean<Row[]>(),
    Dose.find({ patient: patientId, date: { $gte: from } }).lean<DoseRow[]>(),
    Refill.find({ patient: patientId }).sort({ createdAt: -1 }).lean<{ medicine: unknown; status: 'waiting' | 'approved' | 'declined'; answer: string; createdAt: Date }[]>(),
  ]);
  return rows.flatMap((row) => row.medications.map((medicine): CurrentMedicine => {
    const id = String(medicine._id), { issued, course, parts, guessed, asNeeded, running } = plan(row, medicine, today);
    const own = doses.filter((dose) => String(dose.medicine) === id), taken = (date: string) => own.filter((dose) => dose.date === date);
    const refill = refills.find((item) => String(item.medicine) === id);
    const last = issued > from ? issued : from;
    return {
      id, prescriptionId: String(row._id), doctor: doctorPerson(row.doctor), name: medicine.name, dosage: medicine.dosage, frequency: medicine.frequency, duration: medicine.duration, instructions: medicine.instructions ?? '',
      issued, ended: medicine.ended ?? null, running, course, asNeeded, parts, guessed, remind: medicine.remind !== false,
      today: PARTS.filter((part) => taken(today).some(({ slot }) => slot === part)), extraToday: taken(today).filter(({ slot }) => !PARTS.includes(slot as Part)).length,
      week: Array.from({ length: Math.max(0, daysBetween(last, today) + 1) }, (_, i) => addDays(last, i)).map((date) => ({ date, due: parts.length, taken: taken(date).length })),
      refill: refill ? { status: refill.status, answer: refill.answer, asked: dayKey(refill.createdAt) } : null,
      canRefill: !!row.doctor && refill?.status !== 'waiting' && !medicine.refilled,
    };
  })).filter((item) => item.running || daysBetween(item.ended ?? item.issued, today) < 365);
}
/** One line each, for the doctor: "Cetirizine, 10 mg". */
export async function takingNow(patientId: string) {
  return (await listMedicines(patientId)).filter(({ running }) => running).map(({ name, dosage }) => `${name}, ${dosage}`);
}

async function own(session: Session, id: string) {
  const medicine = objectId(id, 'medicine');
  const row = await Prescription.findOne({ patient: { $in: await peopleOf(session) }, 'medications._id': medicine }).populate(withDoctor).lean<Row>();
  if (!row) throw new HttpError(404, 'We couldn’t find that medicine.');
  return { row, medicine: row.medications.find(({ _id }) => String(_id) === medicine.toLowerCase())! };
}
export async function changeMedicine(session: Session, id: string, body: Body) {
  const { row, medicine } = await own(session, id), change: Record<string, unknown> = {};
  if (body.parts !== undefined) {
    if (!Array.isArray(body.parts) || body.parts.some((part) => !PARTS.includes(part))) throw new HttpError(400, 'Pick from morning, noon, evening and bedtime.');
    change.parts = PARTS.filter((part) => (body.parts as Part[]).includes(part));
  }
  if (typeof body.remind === 'boolean') change.remind = body.remind;
  if (typeof body.stopped === 'boolean') {
    if (medicine.refilled) throw new HttpError(409, 'A newer prescription took over from this one.');
    change.ended = body.stopped ? dayKey(new Date()) : null;
  }
  if (!Object.keys(change).length) throw new HttpError(400, 'The request was not valid.');
  await Prescription.updateOne({ _id: row._id, 'medications._id': medicine._id }, { $set: Object.fromEntries(Object.entries(change).map(([key, value]) => [`medications.$.${key}`, value])) });
}
export async function markDose(session: Session, id: string, body: Body) {
  const { row, medicine } = await own(session, id), now = new Date(), today = dayKey(now), date = body.date ?? today;
  const { issued, running, parts, asNeeded } = plan(row, medicine, today);
  if (!isDayKey(date) || date > today || date < addDays(today, -6) || date < issued) throw new HttpError(400, 'You can mark doses for the last 7 days.');
  if (!running) throw new HttpError(409, 'This medicine has ended.');
  const patient = row.patient, key = { medicine: medicine._id, date };
  if (body.part === 'extra' && asNeeded) {
    if (body.taken !== false) {
      if (await Dose.countDocuments(key) >= 24) throw new HttpError(409, 'That’s a lot of doses for one day. If you really took them, call your doctor.');
      return void await Dose.create({ ...key, patient, slot: now.toISOString(), takenAt: now });
    }
    const last = await Dose.findOne(key).sort({ takenAt: -1 }).select('_id').lean<{ _id: unknown }>();
    return void (last && await Dose.deleteOne({ _id: last._id }));
  }
  if (!parts.includes(body.part as Part)) throw new HttpError(400, 'You don’t take this medicine at that time.');
  const dose = { ...key, slot: body.part };
  if (body.taken === false) await Dose.deleteOne(dose);
  else await Dose.updateOne(dose, { $setOnInsert: { patient, takenAt: now } }, { upsert: true });
}

export async function askRefill(session: Session, id: string, body: Body) {
  const { row, medicine } = await own(session, id), note = text(body, 'note', 'Your note', { max: 300, optional: true });
  if (medicine.refilled) throw new HttpError(409, 'This was already refilled. Ask again from the newer prescription.');
  const doctor = row.doctor;
  if (!doctor || !(await Doctor.exists({ _id: doctor._id, ...listed(new Date()) }))) throw new HttpError(409, 'That doctor doesn’t see patients on LinKod any more. Book another doctor to get it again.');
  await limit(`refill|${session.id}`, 20, 24 * 60, 'You’ve asked for many refills today. Try again tomorrow.');
  const patient = await Patient.findById(row.patient).select('firstname lastname').lean<UserRow>();
  try { await Refill.create({ patient: row.patient, doctor: doctor._id, prescription: row._id, medicine: medicine._id, note }); } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new HttpError(409, 'You already asked. We’ll tell you when the doctor answers.');
    throw error;
  }
  await notify(doctor._id, 'requests', { title: 'A refill was asked for', message: `${patient!.firstname} ${patient!.lastname} asks for ${medicine.name}, ${medicine.dosage}.`, link: '/requests' });
}

interface RefillRow { _id: unknown; patient: UserRow | null; prescription: unknown; medicine: unknown; note: string; status: RefillItem['status']; answer: string; createdAt: Date }
export async function listRefills(session: Session): Promise<RefillItem[]> {
  const rows = await Refill.find({ doctor: session.id }).sort({ createdAt: -1 }).limit(100).populate({ ...withPatient, select: `${withPatient.select} allergies` }).lean<RefillRow[]>();
  const prescriptions = await Prescription.find({ _id: { $in: rows.map(({ prescription }) => prescription) } }).lean<Row[]>();
  return rows.flatMap((row) => {
    const medicine = prescriptions.find(({ _id }) => String(_id) === String(row.prescription))?.medications.find(({ _id }) => String(_id) === String(row.medicine));
    return medicine ? [{
      id: String(row._id), patient: person(row.patient), note: row.note, asked: dayKey(row.createdAt), status: row.status, answer: row.answer, allergies: row.patient?.allergies ?? [],
      medicine: { name: medicine.name, dosage: medicine.dosage, frequency: medicine.frequency, duration: medicine.duration, instructions: medicine.instructions ?? '' },
    }] : [];
  });
}
export async function answerRefill(session: Session, id: string, body: Body) {
  const row = await Refill.findOne({ _id: objectId(id, 'request'), doctor: session.id }).lean<{ _id: unknown; patient: unknown; prescription: unknown; medicine: unknown; status: string }>();
  if (!row) throw new HttpError(404, 'We couldn’t find that request.');
  await requirePatientOf(session, String(row.patient));
  if (body.action !== 'approve' && body.action !== 'decline') throw new HttpError(400, 'The request was not valid.');
  const approve = body.action === 'approve', answer = text(body, 'answer', 'The reason', { max: 300, optional: approve });
  const old = (await Prescription.findOne({ _id: row.prescription, doctor: session.id }).lean<Row>())?.medications.find(({ _id }) => String(_id) === String(row.medicine));
  if (!old) throw new HttpError(404, 'We couldn’t find that prescription.');
  const again = { name: old.name, dosage: old.dosage, frequency: old.frequency, duration: approve ? text(body, 'duration', 'How long to take it', { max: 120 }) : '', instructions: old.instructions ?? '' };
  const [medicine] = approve ? await checkAllergies(String(row.patient), [again], body.allergyChecked) : [];
  // Answered in one step, so a double click can't write two prescriptions.
  const saved = await Refill.updateOne({ _id: row._id, status: 'waiting' }, { $set: { status: approve ? 'approved' : 'declined', answer, answeredAt: new Date() } });
  if (!saved.modifiedCount) throw new HttpError(409, 'You already answered this one.');
  if (approve) {
    await Prescription.create({ doctor: session.id, patient: row.patient, medications: [{ ...medicine, ...(old.parts ? { parts: old.parts } : {}), remind: old.remind !== false }] });
    await Prescription.updateOne({ _id: row.prescription, 'medications._id': row.medicine }, { $set: { 'medications.$.ended': dayKey(new Date()), 'medications.$.refilled': true } });
  }
  await notify(row.patient, 'records', { title: approve ? 'Your refill is ready' : 'Your refill was declined', message: approve ? `Dr. ${session.last} wrote a new prescription for ${old.name}.` : `Dr. ${session.last} wrote about ${old.name}: “${answer}”`, link: `/records/medicines?for=${row.patient}` });
}
