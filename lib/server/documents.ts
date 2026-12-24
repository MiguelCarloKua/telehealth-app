// Files patients keep, and files sent in a visit's chat. The bytes are in GridFS and are only ever sent through `openFile`.
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import { fileKind, FILE_TYPES, MAX_FILE, type FileKind } from '@/lib/files';
import { Appointment } from '@/lib/models/Appointment';
import { Doctor } from '@/lib/models/Doctor';
import { PatientFileItem } from '@/lib/models/PatientFileItem';
import type { FileItem, Person } from '@/lib/types';
import { peopleOf, subject } from './family';
import { HttpError, objectId, text } from './http';
import { limit } from './limit';
import { notify } from './notify';
import { logOpened } from './opened';
import type { Session } from './session';
import { person, type UserRow } from './shape';
import { requirePatientOf } from './visits';

const MOST_FILES = 60;
export interface FileRow {
  _id: mongoose.Types.ObjectId; patient: mongoose.Types.ObjectId; by: UserRow | null; byDoctor: boolean; name: string; kind: FileKind; size: number; file: mongoose.Types.ObjectId;
  visit: mongoose.Types.ObjectId | null; sharedWith: { doctor: UserRow | null; at: Date }[]; createdAt: Date;
}
const people = [{ path: 'by', select: 'firstname lastname role' }, { path: 'sharedWith.doctor', model: Doctor, select: 'firstname lastname profileImage face' }];
const bucket = async () => { await connectDB(); return new mongoose.mongo.GridFSBucket(mongoose.connection.db!, { bucketName: 'files' }); };
const show = (row: FileRow): FileItem => ({
  id: String(row._id), name: row.name, kind: row.kind, size: row.size, added: row.createdAt.toISOString(), from: row.byDoctor ? `Dr. ${row.by?.lastname ?? ''}`.trim() : null, visitId: row.visit ? String(row.visit) : null,
  sharedWith: row.sharedWith.filter(({ doctor }) => doctor).map(({ doctor, at }) => ({ doctor: person(doctor), since: at.toISOString() })),
});

/** Reads one file from a form. The size is checked before anything is read, and the type by looking at the bytes. */
export async function readUpload(request: Request) {
  const size = Number(request.headers.get('content-length'));
  if (!size) throw new HttpError(411, 'Choose a file first.');
  const tooBig = new HttpError(413, 'That file is over 4 MB. Take a smaller photo, or split the PDF.');
  if (size > MAX_FILE + 20_000) throw tooBig;
  const form = await request.formData().catch(() => null), file = form?.get('file');
  if (!form || !(file instanceof File) || !file.size) throw new HttpError(400, 'Choose a file first.');
  if (file.size > MAX_FILE) throw tooBig;
  const bytes = Buffer.from(await file.arrayBuffer()), kind = fileKind(bytes);
  if (!kind) throw new HttpError(415, 'That file is not a PDF, JPG, PNG or WebP. Take a photo of it, or save it as a PDF.');
  const field = (key: string) => { const value = form.get(key); return typeof value === 'string' ? value : undefined; };
  return { bytes, kind, field, name: cleanName(field('name') || file.name) };
}
const cleanName = (value: string) => value.replace(/[\p{Cc}\p{Cf}/\\]+/gu, ' ').trim().slice(0, 120).trim() || 'Document';

export async function storeFile(row: { patient: string; by: string; byDoctor?: boolean; visit?: string; sharedWith?: { doctor: string }[] }, { bytes, kind, name }: { bytes: Buffer; kind: FileKind; name: string }) {
  if (await PatientFileItem.countDocuments({ patient: row.patient }) >= MOST_FILES) throw new HttpError(409, `You can keep ${MOST_FILES} documents. Delete one you don’t need first.`);
  const files = await bucket(), upload = files.openUploadStream(row.patient);
  await new Promise<void>((done, fail) => { upload.once('finish', () => done()); upload.once('error', fail); upload.end(bytes); });
  try { return await PatientFileItem.create({ ...row, name, kind, size: bytes.length, file: upload.id }); } catch (error) { await files.delete(upload.id).catch(() => {}); throw error; }
}
/** The doctors a patient can share with: the ones they have, or had, a visit with. */
export async function doctorsOf(patient: string): Promise<Person[]> {
  const ids = await Appointment.find({ patient, status: { $ne: 'cancelled' } }).distinct('doctor');
  return (await Doctor.find({ _id: { $in: ids }, closedAt: null, approval: 'approved' }).select('firstname lastname profileImage face').sort({ lastname: 1 }).lean<UserRow[]>()).map(person);
}
export async function listFiles(patient: string) {
  return (await PatientFileItem.find({ patient }).sort({ createdAt: -1 }).populate(people).lean<FileRow[]>()).map(show);
}
/** What this doctor may open. Who else has it is the patient's business. */
export async function filesSharedWith(doctor: string, patient: string): Promise<FileItem[]> {
  const rows = await PatientFileItem.find({ patient, 'sharedWith.doctor': doctor }).sort({ createdAt: -1 }).populate(people).lean<FileRow[]>();
  return rows.map((row) => ({ ...show(row), sharedWith: [] }));
}
export async function addFile(session: Session, request: Request) {
  await limit(`upload|${session.id}`, 40, 60, 'You’ve added a lot of files this hour. Try again later.');
  const upload = await readUpload(request), patient = await subject(session, upload.field('for'));
  const made = await storeFile({ patient, by: session.id }, upload);
  return { id: String(made._id) };
}
/** A photo or file sent in a visit. It joins the patient's documents, and both people in the visit can open it. */
export async function addChatFile(session: Session, visit: string, patient: string, doctor: string, request: Request) {
  await limit(`upload|${session.id}`, 40, 60, 'You’ve added a lot of files this hour. Try again later.');
  const upload = await readUpload(request);
  return storeFile({ patient, by: session.id, byDoctor: session.role === 'doctor', visit, sharedWith: [{ doctor }] }, upload);
}

async function own(session: Session, id: string) {
  const row = await PatientFileItem.findOne({ _id: objectId(id, 'document'), patient: { $in: await peopleOf(session) } }).lean<{ _id: unknown; patient: unknown; name: string; file: mongoose.Types.ObjectId }>();
  if (!row) throw new HttpError(404, 'We couldn’t find that document.');
  return row;
}
export async function changeFile(session: Session, id: string, body: Record<string, unknown>) {
  const row = await own(session, id);
  if (body.name !== undefined) await PatientFileItem.updateOne({ _id: row._id }, { $set: { name: cleanName(text(body, 'name', 'The name', { max: 120 })) } });
  if (body.unshare !== undefined) await PatientFileItem.updateOne({ _id: row._id }, { $pull: { sharedWith: { doctor: objectId(body.unshare, 'doctor') } } });
  if (body.share !== undefined) {
    const doctor = objectId(body.share, 'doctor');
    if (!(await doctorsOf(String(row.patient))).some((item) => item.id === doctor)) throw new HttpError(403, 'You can share with doctors you have a visit with.');
    const added = await PatientFileItem.updateOne({ _id: row._id, 'sharedWith.doctor': { $ne: doctor } }, { $push: { sharedWith: { doctor } } });
    if (added.modifiedCount) await notify(doctor, 'requests', { title: 'A document was shared', message: `${session.first} ${session.last} shared a document with you.`, link: `/patients/${row.patient}/records` });
  }
}
export async function deleteFile(session: Session, id: string) {
  const row = await own(session, id);
  await PatientFileItem.deleteOne({ _id: row._id });
  await (await bucket()).delete(row.file).catch(() => {});
}
/** Everything a patient has, when their account or a family member is removed. */
export async function deleteFilesOf(patient: string) {
  const files = await PatientFileItem.find({ patient }).distinct('file'), store = await bucket();
  await PatientFileItem.deleteMany({ patient });
  for (const id of files) await store.delete(id as mongoose.Types.ObjectId).catch(() => {});
}
export async function readBytes(file: mongoose.Types.ObjectId): Promise<Buffer> {
  const parts: Buffer[] = [];
  for await (const part of (await bucket()).openDownloadStream(file)) parts.push(part as Buffer);
  return Buffer.concat(parts);
}

/** The only way to read a document. Patients open their own. Doctors open what is shared with them now, while they share a visit, and it is written down first. */
export async function openFile(session: Session, id: string) {
  const _id = objectId(id, 'document'), missing = new HttpError(404, 'We couldn’t find that document. It may have been removed.');
  const row = await PatientFileItem.findOne(session.role === 'patient' ? { _id, patient: { $in: await peopleOf(session) } } : { _id, 'sharedWith.doctor': session.id })
    .lean<{ _id: unknown; patient: unknown; name: string; kind: FileKind; file: mongoose.Types.ObjectId }>();
  if (!row) throw missing;
  if (session.role === 'doctor') {
    await requirePatientOf(session, String(row.patient)).catch(() => { throw missing; });
    await logOpened(session, String(row.patient), 'document', String(row._id), row.name);
  }
  const bytes = await readBytes(row.file).catch(() => { throw missing; });
  const name = `${row.name.replace(/\.(pdf|jpe?g|png|webp)$/i, '')}.${row.kind === 'jpeg' ? 'jpg' : row.kind}`;
  return new Response(new Uint8Array(bytes), { headers: {
    'Content-Type': FILE_TYPES[row.kind], 'Content-Length': String(bytes.length), 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
    // next.config.ts adds the rule that nothing inside an uploaded file may run or load anything.
    'Content-Disposition': `inline; filename="document.${row.kind}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (letter) => `%${letter.charCodeAt(0).toString(16)}`)}`,
  } });
}
