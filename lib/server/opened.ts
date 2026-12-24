// Writes down who opened a patient's file or document. Only the server can add to it, and nothing in the app edits it.
import { Opening } from '@/lib/models/Opening';
import type { Opened } from '@/lib/types';
import type { Session } from './session';

/** Awaited before anything is sent, so nothing can be read without being written down. */
export async function logOpened(doctor: Session, patient: string, what: Opened['what'], target = '', name = '') {
  const now = new Date(), hour = now.toISOString().slice(0, 13);
  const change = { $set: { at: now }, $inc: { times: 1 }, $setOnInsert: { patient, doctor: doctor.id, doctorName: `Dr. ${doctor.first} ${doctor.last}`, what, name } };
  const save = () => Opening.updateOne({ key: `${doctor.id}|${patient}|${what}|${target}|${hour}` }, change, { upsert: true });
  await save().catch((error: { code?: number }) => { if (error.code === 11000) return save(); throw error; });
}
export async function listOpened(patient: string): Promise<Opened[]> {
  const rows = await Opening.find({ patient }).sort({ at: -1 }).limit(300).lean<{ _id: unknown; doctorName: string; what: Opened['what']; name: string; at: Date; times: number }[]>();
  return rows.map((row) => ({ id: String(row._id), doctor: row.doctorName, what: row.what, name: row.name, at: row.at.toISOString(), times: row.times }));
}
