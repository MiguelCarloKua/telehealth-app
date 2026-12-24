import type { UserRow } from './shape';
import { dayKey, isDayKey } from '@/lib/time';
import { HttpError, numberIn, textList } from './http';

type Body = Record<string, unknown>;
export function readBirthday(value: unknown) {
  if (!isDayKey(value) || value > dayKey(new Date()) || value < '1900-01-01') throw new HttpError(400, 'Check the date of birth.');
  return new Date(`${value}T00:00:00Z`);
}
export function readGender(value: unknown) {
  if (!['male', 'female', 'other'].includes(value as string)) throw new HttpError(400, 'Choose a gender.');
  return value;
}
/** The health basics that were sent, for a patient or someone in their family. */
export function readBasics(body: Body) {
  const change: Record<string, unknown> = {}, has = (key: string) => body[key] !== undefined;
  if (has('birthday')) change.dateOfBirth = readBirthday(body.birthday);
  if (has('gender')) change.gender = readGender(body.gender);
  if (has('height')) change.height = numberIn(body.height, 'Height in cm', 30, 260);
  if (has('weight')) change.weight = numberIn(body.weight, 'Weight in kg', 1, 400);
  if (has('bloodType')) {
    const type = body.bloodType || null;
    if (type && !['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].includes(type as string)) throw new HttpError(400, 'Pick a blood type from the list.');
    change.bloodType = type;
  }
  if (has('allergies')) change.allergies = textList(body.allergies, 'Allergies');
  if (has('conditions')) change.medicalHistory = textList(body.conditions, 'Conditions');
  return change;
}
export const showBasics = (row: UserRow) => ({ height: row.height ?? null, weight: row.weight ?? null, bloodType: row.bloodType ?? null, allergies: row.allergies ?? [], conditions: row.medicalHistory ?? [] });
