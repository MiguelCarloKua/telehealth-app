// Called by a scheduler every few minutes. Each reminder has its own key and the database keeps keys unique, so calling this twice, or from two servers at once, never sends one twice.
import { Appointment } from '@/lib/models/Appointment';
import { Doctor } from '@/lib/models/Doctor';
import { Dose } from '@/lib/models/Dose';
import { Patient } from '@/lib/models/Patient';
import { Prescription } from '@/lib/models/Prescription';
import { User } from '@/lib/models/User';
import { Wait } from '@/lib/models/Wait';
import { EARLY, PARTS, settingsOf, type Role } from '@/lib/settings';
import { addDays, at, clock, dayKey, longDayText, relativeDay, startOfDay, timeText, toMinutes } from '@/lib/time';
import { deliverWaiting, notify } from './notify';
import { plan } from './medicines';
import type { UserRow } from './shape';
import { checkWaits } from './waitlist';

/** A medicine reminder that is more than this late is skipped. */
const LATE_MINUTES = 90;
const LICENSE_DAYS = 30;

async function visitReminders(now: Date) {
  const today = dayKey(now);
  const rows = await Appointment.find({ status: { $in: ['scheduled', 'rescheduled'] }, scheduledDate: { $gte: startOfDay(today), $lte: startOfDay(addDays(today, EARLY[0] / 1440 + 1)) } })
    .lean<{ _id: unknown; doctor: unknown; patient: unknown; scheduledDate: Date; startTime: string; type: string; timeSetAt?: Date; createdAt?: Date }[]>();
  const users = new Map((await User.find({ _id: { $in: rows.flatMap((row) => [row.doctor, row.patient]) } }).select('role firstname lastname prefs guardian').lean<UserRow[]>()).map((user) => [String(user._id), user]));
  const guardians = new Map((await User.find({ _id: { $in: [...users.values()].map(({ guardian }) => guardian).filter(Boolean) } }).select('role prefs').lean<UserRow[]>()).map((user) => [String(user._id), user]));
  let sent = 0;
  for (const row of rows) {
    const doctor = users.get(String(row.doctor)), patient = users.get(String(row.patient));
    if (!doctor || !patient) continue;
    const date = dayKey(row.scheduledDate), start = at(date, row.startTime).getTime(), minutes = (start - now.getTime()) / 60_000;
    if (minutes <= 0) continue;
    for (const who of [patient, doctor]) {
      const keeper = who.guardian ? guardians.get(String(who.guardian)) : who;
      if (!keeper) continue;
      // Of the reminders that are due, only the one closest to the visit is worth sending.
      const lead = Math.min(...settingsOf(keeper.role as Role, keeper.prefs).remind.filter((value) => minutes <= value));
      const picked = row.timeSetAt ?? row.createdAt;
      if (!Number.isFinite(lead) || (picked && picked.getTime() > start - lead * 60_000)) continue;
      const when = `${relativeDay(date, now)} at ${timeText(row.startTime)}`, kind = row.type === 'video' ? 'video call' : 'chat';
      const message = who === doctor ? `${patient.firstname} ${patient.lastname}, ${when}. It’s a ${kind}.` : `${patient.guardian ? `${patient.firstname} sees` : 'You’re seeing'} Dr. ${doctor.lastname} ${when.replace(/^T/, 't')}. It’s a ${kind}. You can join 10 minutes before.`;
      if (await notify(who._id, 'reminders', { title: `Visit ${when.replace(/^T/, 't')}`, message, link: who === doctor ? '/dashboard' : '/appointments', key: `visit|${row._id}|${who._id}|${date}T${row.startTime}|${lead}` })) sent++;
    }
  }
  return sent;
}

async function medicineReminders(now: Date) {
  const today = dayKey(now), minute = toMinutes(clock(now));
  const rows = await Prescription.find({ status: 'active', issuedDate: { $lte: now } }).lean<(Parameters<typeof plan>[0] & { patient: unknown; medications: Parameters<typeof plan>[1][] })[]>();
  const due = new Map<string, { id: string; name: string; parts: string[] }[]>();
  for (const row of rows) for (const medicine of row.medications) {
    const { running, parts } = plan(row, medicine, today);
    if (running && medicine.remind !== false && parts.length) due.set(String(row.patient), [...(due.get(String(row.patient)) ?? []), { id: String(medicine._id), name: `${medicine.name}, ${medicine.dosage}`, parts }]);
  }
  const patients = await Patient.find({ _id: { $in: [...due.keys()] }, closedAt: null }).select('firstname prefs guardian').lean<UserRow[]>();
  const guardians = new Map((await Patient.find({ _id: { $in: patients.map(({ guardian }) => guardian).filter(Boolean) } }).select('prefs').lean<UserRow[]>()).map((user) => [String(user._id), user]));
  const taken = new Set((await Dose.find({ date: today, patient: { $in: patients.map(({ _id }) => _id) } }).lean<{ medicine: unknown; slot: string }[]>()).map((dose) => `${dose.medicine}|${dose.slot}`));
  let sent = 0;
  for (const patient of patients) {
    const id = String(patient._id), times = settingsOf('patient', (patient.guardian ? guardians.get(String(patient.guardian)) : patient)?.prefs).doseTimes;
    for (const part of PARTS) {
      const late = minute - toMinutes(times[part]);
      if (late < 0 || late > LATE_MINUTES) continue;
      const list = due.get(id)!.filter((medicine) => medicine.parts.includes(part) && !taken.has(`${medicine.id}|${part}`));
      if (list.length && await notify(id, 'medicines', { title: patient.guardian ? `Time for ${patient.firstname}’s medicine` : 'Time for your medicine', message: `${list.map(({ name }) => name).join('; ')}. Mark it once it’s taken.`, link: `/records/medicines?for=${id}`, key: `dose|${id}|${today}|${part}` })) sent++;
    }
  }
  return sent;
}

async function licenseReminders(now: Date) {
  const today = dayKey(now), rows = await Doctor.find({ closedAt: null, approval: 'approved', licenseExpires: { $ne: null, $lte: addDays(today, LICENSE_DAYS) } }).select('firstname lastname licenseExpires').lean<UserRow[]>();
  const admins = rows.length ? await User.find({ role: 'admin', closedAt: null }).distinct('_id') : [];
  let sent = 0;
  for (const row of rows) {
    const over = row.licenseExpires! < today, key = `license|${row._id}|${row.licenseExpires}|${over ? 'over' : 'soon'}`, day = longDayText(row.licenseExpires!);
    if (await notify(row._id, 'security', { title: over ? 'Your license has run out' : 'Your license runs out soon', message: over ? `It was valid until ${day}. Patients can’t book you until an admin saves the new date.` : `It’s valid until ${day}. Patients can’t book you after that. Renew it, then tell an admin.`, link: '/settings/practice', key })) sent++;
    for (const admin of admins) if (await notify(admin, 'doctors', { title: over ? 'A license has run out' : 'A license runs out soon', message: `Dr. ${row.firstname} ${row.lastname}, ${day}.`, link: '/licenses', key: `${key}|${admin}` })) sent++;
  }
  return sent;
}

export async function runReminders(now = new Date()) {
  const visits = await visitReminders(now), medicines = await medicineReminders(now), licenses = await licenseReminders(now);
  let openings = 0;
  for (const doctor of await Wait.find({ date: { $gte: dayKey(now) } }).distinct('doctor')) openings += await checkWaits(String(doctor));
  return { visits, medicines, licenses, openings, emails: await deliverWaiting(now) };
}
