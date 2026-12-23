import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { AIConversation } from '@/lib/models/AIConversation';
import { Appointment } from '@/lib/models/Appointment';
import { ClinicalNote } from '@/lib/models/ClinicalNote';
import { ConsultationMessage } from '@/lib/models/ConsultationMessage';
import { Doctor } from '@/lib/models/Doctor';
import { Notification } from '@/lib/models/Notification';
import { Patient } from '@/lib/models/Patient';
import { Prescription } from '@/lib/models/Prescription';
import { Rating } from '@/lib/models/Rating';
import { User } from '@/lib/models/User';
import { findArea } from '@/lib/areas';
import { passwordProblem } from '@/lib/password';
import { HttpError, image, numberIn, readBody, route, text, textList } from '@/lib/server/http';
import { limit } from '@/lib/server/limit';
import { endSession, requireSession, startSession } from '@/lib/server/session';
import { person, type UserRow } from '@/lib/server/shape';
import { blockedDay, type Hours } from '@/lib/slots';
import { dayKey, isDayKey, isTime, startOfDay, weekday } from '@/lib/time';
import type { Me } from '@/lib/types';

const DAYS = Array.from({ length: 7 }, (_, i) => weekday(`2024-01-0${i + 1}`)); // Monday first

async function show(id: string): Promise<Me> {
  const row = await User.findById(id).select('-password').lean<UserRow>();
  if (!row) throw new HttpError(401, 'Please log in again.');
  return {
    ...person(row), role: row.role, email: row.email, phone: row.phoneNumber,
    height: row.height ?? null, weight: row.weight ?? null, bloodType: row.bloodType ?? null, allergies: row.allergies ?? [], conditions: row.medicalHistory ?? [],
    area: (row.role === 'doctor' ? row.location?.barangay : row.area) || null, onboarded: row.role === 'doctor' || (row.height ?? 0) > 0,
    specialty: row.specialty ?? '', bio: row.bio ?? '', years: row.experience ?? 0, license: row.licenseNumber ?? '', treats: row.expertiseTags ?? [],
    hours: (row.availableSlots ?? []).map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime })),
    blocked: (row.blockedDates ?? []).map(blockedDay).filter((day) => day >= dayKey(new Date())).sort(),
  };
}

function readHours(value: unknown): Hours[] {
  if (!Array.isArray(value) || value.length > 21) throw new HttpError(400, 'Your hours are not valid.');
  return value.map((item) => {
    const { dayOfWeek, startTime, endTime } = (item ?? {}) as Hours;
    if (!DAYS.includes(dayOfWeek) || !isTime(startTime) || !isTime(endTime)) throw new HttpError(400, 'Your hours are not valid.');
    if (startTime >= endTime) throw new HttpError(400, `On ${dayOfWeek}, the end time should be after the start time.`);
    return { dayOfWeek, startTime, endTime };
  });
}

export const GET = route(async () => show((await requireSession()).id));

/** Changes only the fields listed here. Role, license, email and everything else are ignored. */
export const PATCH = route(async (request) => {
  const session = await requireSession();
  const body = await readBody(request);
  const change: Record<string, unknown> = {};
  const has = (key: string) => body[key] !== undefined;

  if (has('newPassword')) {
    await limit(`password|${session.id}`, 8, 15);
    const user = await User.findById(session.id).select('password').lean<UserRow>();
    if (typeof body.password !== 'string' || !(await bcrypt.compare(body.password, user!.password))) throw new HttpError(400, 'Your current password is not right.');
    const problem = passwordProblem(body.newPassword);
    if (problem) throw new HttpError(400, problem);
    change.password = await bcrypt.hash(body.newPassword as string, 10);
  }
  if (has('last')) change.lastname = text(body, 'last', 'Your last name', { max: 80 });
  if (has('image')) change.profileImage = image(body.image);
  if (has('phone')) {
    const phone = text(body, 'phone', 'Your phone number', { max: 20 }).replace(/[\s-]/g, '');
    if (!/^\+?\d{7,15}$/.test(phone)) throw new HttpError(400, 'That phone number doesn’t look right.');
    if (await User.exists({ phoneNumber: phone, _id: { $ne: session.id } })) throw new HttpError(409, 'That phone number already has an account.');
    change.phoneNumber = phone;
  }
  const area = has('area') ? findArea(body.area as string) : null;
  if (has('area') && !area) throw new HttpError(400, 'Pick an area from the list.');

  if (session.role === 'patient') {
    if (area) change.area = area.name;
    if (has('height')) change.height = numberIn(body.height, 'Height in cm', 30, 260);
    if (has('weight')) change.weight = numberIn(body.weight, 'Weight in kg', 1, 400);
    if (has('bloodType')) {
      const type = body.bloodType || null;
      if (type && !['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].includes(type as string)) throw new HttpError(400, 'Pick a blood type from the list.');
      change.bloodType = type;
    }
    if (has('allergies')) change.allergies = textList(body.allergies, 'Allergies');
    if (has('conditions')) change.medicalHistory = textList(body.conditions, 'Conditions');
    await Patient.updateOne({ _id: session.id }, { $set: change });
  } else {
    if (area) change.location = { barangay: area.name, city: area.city, coordinates: { lat: area.lat, lng: area.lng } };
    if (has('specialty')) change.specialty = text(body, 'specialty', 'Your specialty', { max: 80 });
    if (has('bio')) change.bio = text(body, 'bio', 'Your bio', { max: 1000, optional: true });
    if (has('years')) change.experience = numberIn(body.years, 'Years of experience', 0, 80) ?? 0;
    if (has('treats')) change.expertiseTags = textList(body.treats, 'What you treat');
    if (has('hours')) change.availableSlots = readHours(body.hours);
    if (has('blocked')) {
      if (!Array.isArray(body.blocked) || body.blocked.length > 366 || !body.blocked.every(isDayKey)) throw new HttpError(400, 'Your time off is not valid.');
      change.blockedDates = [...new Set(body.blocked)].sort();
    }
    await Doctor.updateOne({ _id: session.id }, { $set: change });
  }
  if (change.password) await startSession(session.id); // logs out every other device
  return show(session.id);
});

export const DELETE = route(async (request) => {
  const session = await requireSession();
  const body = await readBody(request);
  await limit(`password|${session.id}`, 8, 15);
  const user = await User.findById(session.id).select('password').lean<UserRow>();
  if (typeof body.password !== 'string' || !(await bcrypt.compare(body.password, user!.password))) throw new HttpError(400, 'Your password is not right.');

  const id = session.id;
  const ahead = { [session.role]: id, status: { $in: ['scheduled', 'rescheduled', 'in_progress'] }, scheduledDate: { $gte: startOfDay(dayKey(new Date())) } };
  const other = session.role === 'patient' ? 'doctor' : 'patient';
  const affected = await Appointment.find(ahead).distinct(other);
  const name = session.role === 'patient' ? `${session.first} ${session.last}` : `Dr. ${session.last}`;
  await Notification.insertMany(affected.map((to) => ({ user: to, title: 'Visit cancelled', message: `${name} closed their account, so your visit is cancelled.`, type: 'appointment' })));
  await endSession();

  if (session.role === 'patient') {
    const visits = await Appointment.find({ patient: id }).distinct('_id');
    await Promise.all([
      ClinicalNote.deleteMany({ patient: id }), Prescription.deleteMany({ patient: id }), Rating.deleteMany({ patient: id }),
      ConsultationMessage.deleteMany({ appointment: { $in: visits } }), Notification.deleteMany({ user: id }), AIConversation.deleteMany({ patient: id }),
    ]);
    await Appointment.deleteMany({ patient: id });
    await User.deleteOne({ _id: id });
  } else {
    // Patients keep their medical records, so the doctor's name stays on them. Nothing else does.
    await Appointment.updateMany(ahead, { $set: { status: 'cancelled', cancelledAt: new Date(0) }, $unset: { doctorSlot: 1, patientSlot: 1 } });
    await Notification.deleteMany({ user: id });
    await Doctor.updateOne({ _id: id }, { $set: {
      closedAt: new Date(), email: `${id}@closed.invalid`, phoneNumber: `closed-${id}`, licenseNumber: `closed-${id}`, password: randomBytes(32).toString('hex'),
      profileImage: null, bio: '', availableSlots: [], blockedDates: [], sessionToken: null,
    } });
  }
});
