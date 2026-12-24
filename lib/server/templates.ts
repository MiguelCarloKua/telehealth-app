import { NoteTemplate } from '@/lib/models/NoteTemplate';
import type { Template } from '@/lib/types';
import { HttpError, objectId, text } from './http';
import type { Session } from './session';

type Body = Record<string, unknown>;
const PARTS = ['complaint', 'findings', 'diagnosis', 'advice'] as const;
const missing = () => new HttpError(404, 'We couldn’t find that template.');
type Row = Omit<Template, 'id'> & { _id: unknown };
const show = (row: Row): Template => ({ id: String(row._id), name: row.name, complaint: row.complaint, findings: row.findings, diagnosis: row.diagnosis, advice: row.advice });
function read(body: Body) {
  const parts = Object.fromEntries(PARTS.map((key) => [key, text(body, key, 'This part', { optional: true })]));
  if (!Object.values(parts).some(Boolean)) throw new HttpError(400, 'Write something in at least one part.');
  return { name: text(body, 'name', 'The name', { max: 80 }), ...parts };
}
export const listTemplates = async (session: Session) => (await NoteTemplate.find({ doctor: session.id }).sort({ name: 1 }).lean<Row[]>()).map(show);
export async function addTemplate(session: Session, body: Body) {
  if (await NoteTemplate.countDocuments({ doctor: session.id }) >= 40) throw new HttpError(409, 'You can keep 40 templates. Delete one first.');
  return show(await NoteTemplate.create({ ...read(body), doctor: session.id }));
}
export async function changeTemplate(session: Session, id: string, body: Body) {
  const row = await NoteTemplate.findOneAndUpdate({ _id: objectId(id, 'template'), doctor: session.id }, { $set: read(body) }, { returnDocument: 'after' }).lean<Row>();
  if (!row) throw missing();
  return show(row);
}
export async function deleteTemplate(session: Session, id: string) {
  if (!(await NoteTemplate.deleteOne({ _id: objectId(id, 'template'), doctor: session.id })).deletedCount) throw missing();
}
