// Adding, changing and removing the people a patient looks after.
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { Patient } from '@/lib/models/Patient';
import type { FamilyMember, Relation } from '@/lib/types';
import { removePatient } from './account';
import { readBasics, readBirthday, readGender, showBasics } from './basics';
import { HttpError, objectId, text } from './http';
import { checkPassword } from './password';
import type { Session } from './session';
import { person, type UserRow } from './shape';

type Body = Record<string, unknown>;
const MOST = 10;
const show = (row: UserRow): FamilyMember => ({ ...person(row), relation: row.relation ?? 'other', birthday: row.dateOfBirth?.toISOString().slice(0, 10) ?? '', gender: row.gender ?? '', ...showBasics(row) });
const readRelation = (value: unknown): Relation => { if (value !== 'child' && value !== 'parent' && value !== 'other') throw new HttpError(400, 'Say how you’re related.'); return value; };
const names = (body: Body) => ({ firstname: text(body, 'first', 'The first name', { max: 80 }), lastname: text(body, 'last', 'The last name', { max: 80 }) });

export async function listFamily(session: Session) {
  return (await Patient.find({ guardian: session.id }).sort({ createdAt: 1 }).lean<UserRow[]>()).map(show);
}
export async function addMember(session: Session, body: Body) {
  const details = { ...names(body), relation: readRelation(body.relation), dateOfBirth: readBirthday(body.birthday), gender: readGender(body.gender), ...readBasics(body) };
  if (await Patient.countDocuments({ guardian: session.id }) >= MOST) throw new HttpError(409, `You can add up to ${MOST} people.`);
  const _id = new mongoose.Types.ObjectId();
  // A row needs an email, a phone and a password. These can't be typed at the login page, and login refuses family rows as well.
  const made = await Patient.create({ ...details, _id, guardian: session.id, role: 'patient', email: `family-${_id}@family.invalid`, phoneNumber: `family-${_id}`, password: randomBytes(32).toString('hex') });
  return show(made.toObject());
}
export async function changeMember(session: Session, id: string, body: Body) {
  const change = { ...(body.first !== undefined || body.last !== undefined ? names(body) : {}), ...(body.relation !== undefined ? { relation: readRelation(body.relation) } : {}), ...readBasics(body) };
  const row = await Patient.findOneAndUpdate({ _id: objectId(id, 'person'), guardian: session.id }, { $set: change }, { returnDocument: 'after' }).lean<UserRow>();
  if (!row) throw new HttpError(404, 'We couldn’t find that person in your family.');
  return show(row);
}
export async function removeMember(session: Session, id: string, body: Body) {
  const row = await Patient.findOne({ _id: objectId(id, 'person'), guardian: session.id }).select('firstname lastname').lean<UserRow>();
  if (!row) throw new HttpError(404, 'We couldn’t find that person in your family.');
  await checkPassword(session.id, body.password);
  await removePatient(String(row._id), `${row.firstname} ${row.lastname}`);
}
