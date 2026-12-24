// Sample people for the demo. All of them are made up, and their portraits are drawn.
import { randomBytes, randomUUID } from 'node:crypto';
import { crc32, deflateSync } from 'node:zlib';
import bcrypt from 'bcryptjs';
import mongoose, { type Model } from 'mongoose';
import { AIConversation } from '@/lib/models/AIConversation';
import { Appointment } from '@/lib/models/Appointment';
import { ClinicalNote } from '@/lib/models/ClinicalNote';
import { ConsultationMessage } from '@/lib/models/ConsultationMessage';
import { Doctor } from '@/lib/models/Doctor';
import { Dose } from '@/lib/models/Dose';
import { NoteTemplate } from '@/lib/models/NoteTemplate';
import { Notification } from '@/lib/models/Notification';
import { OneTimeToken } from '@/lib/models/OneTimeToken';
import { Opening } from '@/lib/models/Opening';
import { Patient } from '@/lib/models/Patient';
import { PatientFileItem } from '@/lib/models/PatientFileItem';
import { Prescription } from '@/lib/models/Prescription';
import { PrivateNote } from '@/lib/models/PrivateNote';
import { Rating } from '@/lib/models/Rating';
import { Referral } from '@/lib/models/Referral';
import { Refill } from '@/lib/models/Refill';
import { Session } from '@/lib/models/Session';
import { User } from '@/lib/models/User';
import { Wait } from '@/lib/models/Wait';
import { findArea } from '@/lib/areas';
import { addDays, at, clock, dayKey, fromMinutes, startOfDay, toMinutes, weekday } from '@/lib/time';
import type { Face } from '@/lib/types';
import { deleteFilesOf, storeFile } from './documents';

const DOMAIN = '@linkod.example';
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const face = (hair: Face['hair'], skin: string, bg: string, shirt: string, glasses = false): Face => ({ hair, skin, bg, shirt, glasses });

const DOCTORS = [
  { first: 'Bayani', last: 'Magbanua', languages: ['Filipino', 'English', 'Kapampangan'], fee: 500, expires: 700, specialty: 'Family Medicine', years: 9, area: 'Grace Park', treats: ['fever', 'headache', 'flu', 'cough', 'sore throat', 'checkup', 'high blood pressure'], days: [...WEEKDAYS, 'Saturday'], hours: ['09:00', '17:00'], face: face('side', '#C98F5E', '#BCD2FF', '#1E40AF', true), bio: 'Sees whole families, from first fevers to yearly checkups.' },
  { first: 'Hiraya', last: 'Dimasupil', languages: ['Filipino', 'English'], fee: 650, expires: null, specialty: 'Internal Medicine', years: 8, area: 'Sangandaan', treats: ['fatigue', 'diabetes', 'checkup', 'high blood pressure', 'fever'], days: ['Monday', 'Tuesday', 'Thursday'], hours: ['09:30', '11:00'], face: face('bun', '#E0AD7F', '#D6E3FC', '#0F766E'), bio: 'Helps adults manage long-term conditions.' },
  { first: 'Amihan', last: 'Lualhati', languages: ['Filipino', 'English', 'Ilocano'], fee: 1200, expires: 410, specialty: 'Neurology', years: 14, area: 'Tugatog', treats: ['headache', 'migraine', 'dizziness', 'numbness'], days: ['Monday', 'Wednesday', 'Friday'], hours: ['13:00', '17:00'], face: face('long', '#CF9868', '#C9DAFB', '#7C2D12'), bio: 'Focuses on migraine and headaches that keep coming back.' },
  { first: 'Tala', last: 'Marasigan', languages: ['Filipino', 'English'], fee: 800, expires: 900, specialty: 'Dermatology', years: 11, area: 'Karuhatan', treats: ['rash', 'eczema', 'allergy', 'acne', 'itch'], days: ['Tuesday', 'Wednesday', 'Saturday'], hours: ['14:00', '18:00'], face: face('curly', '#B97F50', '#DCE7FD', '#1E40AF'), bio: 'Treats skin problems for children and adults.' },
  { first: 'Crisanto', last: 'Villaluna', languages: ['English', 'Filipino'], fee: 1500, expires: 1000, offers: ['video'], specialty: 'Cardiology', years: 21, area: 'Diliman', treats: ['palpitations', 'high blood pressure', 'heart checkup'], days: ['Tuesday', 'Thursday'], hours: ['08:00', '12:00'], face: face('short', '#D9A675', '#C4D7FB', '#334155'), bio: 'Follows up blood pressure and heart rhythm problems.' },
  { first: 'Mayumi', last: 'Katigbak', languages: ['Filipino', 'English', 'Cebuano'], fee: 600, expires: 300, buffer: 10, specialty: 'Pediatrics', years: 12, area: 'Sampaloc', treats: ['children', 'child', 'baby', 'vaccination', 'fever', 'colds'], days: WEEKDAYS, hours: ['10:00', '16:00'], face: face('long', '#E0AD7F', '#BCD2FF', '#9D174D', true), bio: 'Sees babies, children and teenagers.' },
  { first: 'Dakila', last: 'Pangilinan', languages: ['Filipino', 'Bikol'], fee: 900, expires: 520, offers: ['video'], specialty: 'Orthopedics', years: 17, area: 'Ortigas Center', treats: ['back pain', 'knee', 'shoulder', 'joint', 'sprain'], days: ['Monday', 'Thursday', 'Friday'], hours: ['08:00', '14:00'], face: face('curly', '#A9713F', '#D6E3FC', '#334155', true), bio: 'Helps with joints, old injuries and back pain.' },
  { first: 'Luningning', last: 'Abad', languages: ['English', 'Filipino', 'Hiligaynon'], fee: 1000, expires: 18, specialty: 'Psychiatry', years: 10, area: 'Poblacion', treats: ['anxiety', 'stress', 'insomnia', 'depression', 'sleep'], days: ['Tuesday', 'Wednesday', 'Friday'], hours: ['11:00', '19:00'], face: face('bun', '#C98F5E', '#C9DAFB', '#0F766E', true), bio: 'Works with adults on anxiety, sleep and low mood.' },
];
const PATIENTS = [
  { first: 'Ligaya', last: 'Manalastas', born: '1994-02-14', gender: 'female', area: 'Grace Park', height: 158, weight: 54, blood: 'O+', allergies: ['Penicillin'], conditions: ['Eczema'], face: face('long', '#D9A06F', '#FFBE2E', '#C2410C') },
  { first: 'Ramil', last: 'Tagumpay', born: '1971-08-03', gender: 'male', area: 'Tugatog', height: 169, weight: 78, blood: 'B+', allergies: [], conditions: ['High blood pressure'], face: face('short', '#C48A58', '#FFE1A3', '#334155') },
  { first: 'Belinda', last: 'Maralit', born: '1986-11-21', gender: 'female', area: 'Karuhatan', height: 155, weight: 61, blood: 'A+', allergies: ['Shrimp'], conditions: [], face: face('bun', '#D9A06F', '#FFE1A3', '#9D174D') },
  { first: 'Junjun', last: 'Bulaklak', born: '2001-05-09', gender: 'male', area: 'Sampaloc', height: 172, weight: 66, blood: null, allergies: [], conditions: ['Asthma'], face: face('curly', '#B97F50', '#FFE1A3', '#166534') },
];

const FAMILY = [
  { first: 'Bituin', last: 'Manalastas', relation: 'child', born: '2019-09-12', gender: 'female', height: 118, weight: 21, blood: 'O+', allergies: ['Peanuts'], conditions: ['Asthma'], face: face('bun', '#D9A06F', '#FFE1A3', '#1E40AF') },
  { first: 'Soledad', last: 'Manalastas', relation: 'parent', born: '1958-04-02', gender: 'female', height: 152, weight: 58, blood: null, allergies: [], conditions: ['High blood pressure'], face: face('curly', '#C48A58', '#FFD98A', '#166534', true) },
];
/** Past visits that show what doctors wrote and how patients rated them: doctor, patient, days ago, reason, diagnosis, advice, stars, comment. */
const PAST: [number, number, number, string, string, string, number, string][] = [
  [0, 3, 74, 'Sore throat and fever', 'Viral sore throat.', 'Rest, warm drinks, and paracetamol for the fever.', 5, 'Explained everything slowly and answered all my questions.'],
  [0, 2, 96, 'Yearly checkup', 'Healthy, no concerns.', 'Come back in a year. Walk 30 minutes a day.', 4, 'Started a few minutes late, but the advice was clear.'],
  [3, 2, 51, 'Acne that keeps coming back', 'Moderate acne.', 'Wash twice a day with a mild cleanser. Give it six weeks.', 5, 'Kind, and didn’t rush me.'],
  [3, 3, 120, 'Itchy scalp', 'Dandruff.', 'Use the medicated shampoo twice a week.', 4, ''],
  [2, 1, 64, 'Headaches in the afternoon', 'Tension headache.', 'Take breaks from the screen and drink more water.', 5, 'Found the cause on the first visit.'],
  [4, 1, 88, 'Fast heartbeat after coffee', 'Palpitations from caffeine.', 'Cut down to one cup. Book again if it returns.', 5, 'Very thorough.'],
  [5, 2, 33, 'My son has a cold', 'Common cold.', 'Saline drops and rest.', 4, 'Good with children.'],
  [7, 3, 45, 'Trouble sleeping', 'Short-term insomnia.', 'Same bedtime every day, no phone in bed.', 5, 'I felt heard.'],
];

/** A one-page PDF with plain text, so there is a real file to open. */
function samplePdf(lines: string[]) {
  const words = `BT /F1 13 Tf 60 770 Td 22 TL ${lines.map((line) => `(${line.replace(/([()\\])/g, '\\$1')}) Tj T*`).join(' ')} ET`;
  const parts = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>', `<< /Length ${words.length} >>\nstream\n${words}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  let file = '%PDF-1.4\n'; const at: number[] = [];
  parts.forEach((part, i) => { at.push(file.length); file += `${i + 1} 0 obj\n${part}\nendobj\n`; });
  const from = file.length;
  return Buffer.from(`${file}xref\n0 6\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${from}\n%%EOF\n`, 'latin1');
}
/** A drawn patch of skin with a rash, as a PNG. */
function samplePicture(width = 480, height = 360) {
  const rows = Buffer.alloc((width * 3 + 1) * height), spots = [[190, 150, 54], [262, 188, 66], [230, 236, 38], [318, 140, 26], [150, 214, 22]];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const red = Math.max(...spots.map(([a, b, size]) => Math.max(0, 1 - Math.hypot(x - a, y - b) / size))), shade = 1 - Math.abs(y / height - 0.5) * 0.35, at = y * (width * 3 + 1) + 1 + x * 3, mix = Math.min(1, red * 2.2);
    [[217, 178], [160, 74], [111, 62]].forEach(([skin, rash], i) => { rows[at + i] = Math.round((skin + (rash - skin) * mix) * shade); });
  }
  const chunk = (type: string, data: Buffer) => { const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

/** Removes the sample accounts and what belongs to them. `everything` empties the whole database. */
async function clear(everything: boolean) {
  const known = await User.find(everything ? {} : { email: { $regex: `${DOMAIN.replace('.', '\\.')}$` } }).distinct('_id');
  const people = everything ? known : [...known, ...(await User.find({ guardian: { $in: known } }).distinct('_id'))];
  const own = everything ? {} : { $or: [{ doctor: { $in: people } }, { patient: { $in: people } }] };
  const visits = await Appointment.find(own).distinct('_id');
  const remove = (model: Model<unknown>, filter: Record<string, unknown>) => model.deleteMany(filter);
  for (const patient of await PatientFileItem.find(everything ? {} : { patient: { $in: people } }).distinct('patient')) await deleteFilesOf(String(patient));
  const users = everything ? {} : { user: { $in: people } };
  await Promise.all([
    remove(Dose, everything ? {} : { patient: { $in: people } }), remove(Refill, own), remove(Opening, own), remove(Wait, own), remove(PrivateNote, own), remove(NoteTemplate, everything ? {} : { doctor: { $in: people } }),
    remove(Referral, everything ? {} : { $or: [{ from: { $in: people } }, { to: { $in: people } }, { patient: { $in: people } }] }), remove(Session, users), remove(OneTimeToken, users),
    remove(ConsultationMessage, everything ? {} : { appointment: { $in: visits } }), remove(ClinicalNote, own), remove(Prescription, own), remove(Rating, own),
    remove(Notification, everything ? {} : { user: { $in: people } }), remove(AIConversation, everything ? {} : { patient: { $in: people } }),
  ]);
  await Appointment.deleteMany(own);
  await User.deleteMany({ _id: { $in: people } });
}

export async function seed(plainPassword: string, everything: boolean) {
  await clear(everything);
  await Promise.all([Appointment, User, Rating, Dose, Refill, Opening, Wait, PrivateNote, Session, OneTimeToken, Notification, PatientFileItem].map((model) => model.init()));
  const password = await bcrypt.hash(plainPassword, 10), now = new Date(), today = dayKey(now), emailConfirmedAt = now;
  const doctors = await Doctor.insertMany(DOCTORS.map((d, i) => {
    const area = findArea(d.area)!;
    return {
      firstname: d.first, lastname: d.last, email: `${d.last.toLowerCase()}${DOMAIN}`, phoneNumber: `+63000000010${i}`, role: 'doctor', password, face: d.face, emailConfirmedAt, languages: d.languages, fee: d.fee, offers: 'offers' in d ? d.offers : ['video', 'live_chat'], buffer: 'buffer' in d ? d.buffer : 0, licenseExpires: d.expires === null ? null : addDays(today, d.expires),
      licenseNumber: `SAMPLE-${i + 1}`, specialty: d.specialty, experience: d.years, approval: 'approved', bio: d.bio, expertiseTags: d.treats,
      // Clinics sit a little away from the middle of their area
      location: { barangay: area.name, city: area.city, coordinates: { lat: area.lat + 0.006, lng: area.lng + 0.005 * (i % 2 ? -1 : 1) } },
      availableSlots: d.days.map((dayOfWeek) => ({ dayOfWeek, startTime: d.hours[0], endTime: d.hours[1] })),
    };
  }));
  // One new doctor for an admin to check
  await Doctor.create({ firstname: 'Sinag', lastname: 'Malaya', email: `malaya${DOMAIN}`, phoneNumber: '+630000000109', role: 'doctor', password, face: face('side', '#D9A675', '#C9DAFB', '#166534'), licenseNumber: 'SAMPLE-9', specialty: 'Pulmonology', experience: 0, approval: 'waiting', licenseExpires: addDays(today, 600), emailConfirmedAt });
  const patients = await Patient.insertMany(PATIENTS.map((p, i) => ({
    firstname: p.first, lastname: p.last, email: `${p.first.toLowerCase()}${DOMAIN}`, phoneNumber: `+63000000020${i}`, role: 'patient', password, face: p.face, emailConfirmedAt,
    dateOfBirth: new Date(`${p.born}T00:00:00Z`), gender: p.gender, height: p.height, weight: p.weight, bloodType: p.blood, allergies: p.allergies, medicalHistory: p.conditions, area: p.area,
  })));
  const [magbanua, dimasupil, lualhati, marasigan, , katigbak] = doctors;
  const [ligaya, ramil, belinda, junjun] = patients;
  await Patient.updateOne({ _id: ligaya._id }, { $set: { savedDoctors: [marasigan._id, magbanua._id] } });
  await Patient.updateOne({ _id: junjun._id }, { $set: { 'prefs.privacy.ratingName': true } });
  const [bituin, soledad] = await Patient.insertMany(FAMILY.map((p) => { const _id = new mongoose.Types.ObjectId(); return {
    _id, firstname: p.first, lastname: p.last, guardian: ligaya._id, relation: p.relation, email: `family-${_id}@family.invalid`, phoneNumber: `family-${_id}`, role: 'patient', password: randomBytes(32).toString('hex'), face: p.face,
    dateOfBirth: new Date(`${p.born}T00:00:00Z`), gender: p.gender, height: p.height, weight: p.weight, bloodType: p.blood, allergies: p.allergies, medicalHistory: p.conditions,
  }; }));

  let tomorrow = addDays(today, 1);
  while (weekday(tomorrow) === 'Sunday') tomorrow = addDays(tomorrow, 1);
  // Today's visits are placed around the current time, so there is always a call to try.
  const half = (offset: number) => {
    const minutes = Math.floor(toMinutes(clock(now)) / 30) * 30 + offset;
    return minutes >= 0 && minutes <= 23 * 60 ? fromMinutes(minutes) : null;
  };
  const add = (doctor: typeof magbanua, patient: typeof ligaya, date: string, startTime: string, status: string, type: string, reason: string, notes = '') => {
    const active = status === 'scheduled' || status === 'in_progress';
    return Appointment.create({
      doctor: doctor._id, patient: patient._id, scheduledDate: startOfDay(date), startTime, endTime: fromMinutes(toMinutes(startTime) + 30), status, type, reason, notes, fee: doctor.fee, createdAt: at(addDays(date, -3), '09:00'), timeSetAt: at(addDays(date, -3), '09:00'), room: `linkod-${randomUUID()}`,
      ...(active ? { doctorSlot: `${doctor._id}|${date}|${startTime}`, patientSlot: `${patient._id}|${date}|${startTime}` } : {}),
    });
  };

  await add(magbanua, ligaya, tomorrow, '10:00', 'scheduled', 'video', 'Persistent headache and slight fever');
  const skin = await add(marasigan, ligaya, addDays(today, -8), '14:00', 'completed', 'video', 'Itchy rash on my forearm');
  const pressure = await add(magbanua, ramil, addDays(today, -30), '09:00', 'completed', 'live_chat', 'High blood pressure checkup');
  const unsent = half(-90), live = half(0), later = half(60);
  if (unsent) await add(magbanua, ramil, today, unsent, 'completed', 'live_chat', 'Blood pressure follow-up');
  const cough = await add(magbanua, belinda, today, live ?? '23:00', 'in_progress', 'video', 'Cough for two weeks', 'I already tried lagundi syrup for a week.');
  if (later) await add(magbanua, junjun, today, later, 'scheduled', 'live_chat', 'Annual checkup results');

  // Family visits, and a day that is full, so there is something to wait for
  const cold = await add(katigbak, bituin, addDays(today, -21), '10:00', 'completed', 'video', 'Runny nose and cough at night');
  let checkup = addDays(today, 4);
  while (['Saturday', 'Sunday'].includes(weekday(checkup))) checkup = addDays(checkup, 1);
  await add(magbanua, soledad, checkup, '14:00', 'scheduled', 'video', 'Blood pressure check for my mother');
  let full = addDays(today, 3);
  while (weekday(full) !== 'Tuesday') full = addDays(full, 1);
  for (const [patient, time] of [[ramil, '09:30'], [belinda, '10:00'], [junjun, '10:30']] as const) await add(dimasupil, patient, full, time, 'scheduled', 'video', 'Tired all the time');

  const past = (days: number) => at(addDays(today, -days), '15:00');
  await ClinicalNote.insertMany([
    { appointment: skin._id, doctor: marasigan._id, patient: ligaya._id, chiefComplaint: 'Itchy rash on the left forearm for five days.', clinicalFindings: 'Dry, red patch on the inner forearm, seen by video. No blisters.', diagnosis: 'Mild eczema flare.', recommendations: 'Use an unscented moisturizer twice a day. Avoid the new detergent. Book again if it spreads.', followUpDate: startOfDay(addDays(today, 6)), createdAt: past(8) },
    { appointment: pressure._id, doctor: magbanua._id, patient: ramil._id, chiefComplaint: 'Checkup for high blood pressure.', clinicalFindings: 'Home readings average 142/90, as reported by the patient.', diagnosis: 'High blood pressure, not yet at target.', recommendations: 'Keep a daily log of readings. Cut down on salty food. Follow up in a month.', createdAt: past(30) },
  ]);
  await Prescription.insertMany([
    { appointment: skin._id, doctor: marasigan._id, patient: ligaya._id, issuedDate: past(8), medications: [{ name: 'Cetirizine', dosage: '10 mg', frequency: 'Once a day', duration: '14 days', instructions: 'Take in the evening. It can make you sleepy.' }] },
    { appointment: pressure._id, doctor: magbanua._id, patient: ramil._id, issuedDate: past(30), medications: [{ name: 'Amlodipine', dosage: '5 mg', frequency: 'Once a day', duration: '90 days', instructions: 'Take at the same time each day.' }] },
  ]);
  await ConsultationMessage.insertMany([
    { appointment: cough._id, sender: magbanua._id, senderRole: 'doctor', message: 'Good day, Belinda. Is the cough dry, or is there phlegm?', createdAt: new Date(now.getTime() - 180_000) },
    { appointment: cough._id, sender: belinda._id, senderRole: 'patient', message: 'Dry po, Doc. It’s worse at night.', createdAt: new Date(now.getTime() - 120_000) },
  ]);
  const word = (days: number) => ({ createdAt: past(days), updatedAt: past(days) });
  for (const [d, p, days, reason, diagnosis, advice, stars, comment] of PAST) {
    let date = addDays(today, -days);
    while (weekday(date) === 'Sunday') date = addDays(date, -1);
    const visit = await add(doctors[d], patients[p], date, `${String(9 + (d % 6)).padStart(2, '0')}:30`, 'completed', d % 2 ? 'live_chat' : 'video', reason);
    await ClinicalNote.create({ appointment: visit._id, doctor: doctors[d]._id, patient: patients[p]._id, chiefComplaint: `${reason}.`, clinicalFindings: 'As described during the visit. Nothing worrying seen.', diagnosis, recommendations: advice, ...word(days) });
    await Rating.create({ appointment: visit._id, doctor: doctors[d]._id, patient: patients[p]._id, stars, reason: comment, shown: !!comment, ...word(days) });
  }
  await ClinicalNote.create({ appointment: cold._id, doctor: katigbak._id, patient: bituin._id, chiefComplaint: 'Runny nose and a cough that is worse at night.', clinicalFindings: 'Playful during the call. No trouble breathing.', diagnosis: 'Common cold.', recommendations: 'Fluids and rest. Keep the inhaler close. Book again if the fever returns.', ...word(21) });
  const [rash, , inhaler] = await Prescription.find({ patient: ligaya._id }).sort({ issuedDate: -1 }).then(async ([first]) => {
    const old = await Prescription.create({ doctor: magbanua._id, patient: ligaya._id, issuedDate: past(70), medications: [{ name: 'Mefenamic acid', dosage: '500 mg', frequency: 'Three times a day', duration: '5 days', instructions: 'Take after meals.' }] });
    const child = await Prescription.create({ appointment: cold._id, doctor: katigbak._id, patient: bituin._id, issuedDate: past(5), medications: [{ name: 'Montelukast', dosage: '5 mg', frequency: 'Once a day', duration: '30 days', instructions: 'Chew one tablet before sleeping.', parts: ['bedtime'] }, { name: 'Salbutamol inhaler', dosage: '2 puffs', frequency: 'As needed', duration: '60 days', instructions: 'Use when she wheezes.' }] });
    return [first, old, child];
  });
  await Prescription.updateOne({ _id: rash._id }, { $set: { 'medications.0.parts': ['evening'] } });
  const pills = (await Prescription.findOne({ patient: ramil._id }))!;
  const doses = (patient: { _id: unknown }, medicine: unknown, slot: string, skip: number[]) => Array.from({ length: 6 }, (_, i) => i + 1).filter((day) => !skip.includes(day)).map((day) => ({ patient: patient._id, medicine, date: addDays(today, -day), slot, takenAt: past(day) }));
  await Dose.insertMany([...doses(ligaya, rash.medications[0]._id, 'evening', [3]), ...doses(ramil, pills.medications[0]._id, 'morning', [2, 5]), ...doses(bituin, inhaler.medications[0]._id, 'bedtime', [6])]);
  await Refill.create({ patient: ramil._id, doctor: magbanua._id, prescription: pills._id, medicine: pills.medications[0]._id, note: 'I have about a week left, Doc.' });

  await storeFile({ patient: String(ligaya._id), by: String(ligaya._id), sharedWith: [{ doctor: String(marasigan._id) }] }, { bytes: samplePicture(), kind: 'png', name: 'Rash on my forearm' });
  await storeFile({ patient: String(ligaya._id), by: String(ligaya._id), sharedWith: [{ doctor: String(magbanua._id) }] }, { bytes: samplePdf(['Blood test results', 'Sample file for LinKod. Everything here is made up.', '', 'Name: Ligaya Manalastas', 'Hemoglobin: 13.2 g/dL', 'White cells: 6.8 x 10^9/L', 'Fasting glucose: 5.1 mmol/L']), kind: 'pdf', name: 'Blood test results' });
  await storeFile({ patient: String(bituin._id), by: String(ligaya._id) }, { bytes: samplePdf(['Vaccination card', 'Sample file for LinKod. Everything here is made up.', '', 'Name: Bituin Manalastas', 'MMR: complete', 'DPT: complete']), kind: 'pdf', name: 'Vaccination card' });

  const seen = (doctor: typeof magbanua, patient: { _id: unknown }, what: string, days: number, time: string, name = '') => ({ key: randomUUID(), patient: patient._id, doctor: doctor._id, doctorName: `Dr. ${doctor.firstname} ${doctor.lastname}`, what, name, at: at(addDays(today, -days), time), times: 1 });
  await Opening.insertMany([seen(magbanua, ligaya, 'file', 2, '16:05'), seen(magbanua, ligaya, 'document', 2, '16:07', 'Blood test results'), seen(marasigan, ligaya, 'document', 8, '13:52', 'Rash on my forearm'), seen(marasigan, ligaya, 'file', 8, '13:50'), seen(katigbak, bituin, 'file', 21, '09:55')]);
  await Referral.create({ patient: ligaya._id, from: magbanua._id, to: lualhati._id, reason: 'Your headaches keep coming back. A neurologist can check for migraine.' });
  await PrivateNote.create({ doctor: magbanua._id, patient: ramil._id, text: 'Skips the evening walk when it rains. Ask about salt again next time.' });
  await NoteTemplate.insertMany([
    { doctor: magbanua._id, name: 'Common cold', complaint: 'Runny nose, cough and mild fever.', findings: 'No trouble breathing. Speaks in full sentences.', diagnosis: 'Viral upper respiratory infection.', advice: 'Rest and drink plenty of water. Book again if the fever lasts more than three days.' },
    { doctor: magbanua._id, name: 'Blood pressure follow-up', complaint: 'Follow-up for high blood pressure.', findings: 'Home readings, as reported by the patient: ', diagnosis: 'High blood pressure.', advice: 'Keep a daily log of readings. Cut down on salty food. Follow up in a month.' },
    { doctor: magbanua._id, name: 'Yearly checkup', complaint: 'Yearly checkup, no complaints.', findings: '', diagnosis: 'Healthy, no concerns.', advice: 'Come back in a year. Walk 30 minutes a day.' },
  ]);
  await Wait.create({ patient: ligaya._id, doctor: dimasupil._id, date: full, expiresAt: startOfDay(addDays(full, 1)) });
  await Session.create({ user: ligaya._id, token: randomBytes(32).toString('hex'), device: 'Firefox on Android', createdAt: past(2), seenAt: past(1), expiresAt: startOfDay(addDays(today, 5)) });
  await Notification.insertMany([
    { user: ligaya._id, title: 'Visit booked', message: 'You’re seeing Dr. Magbanua at 10:00 AM.', kind: 'visits', link: '/patient/appointments' },
    { user: belinda._id, title: 'Your doctor is ready', message: 'Dr. Magbanua has started your visit. You can join now.', kind: 'visits', link: `/patient/consultations/${cough._id}` },
    { user: magbanua._id, title: 'New visit', message: 'Ligaya Manalastas booked 10:00 AM.', kind: 'visits', link: '/doctor/schedule' },
    { user: magbanua._id, title: 'A refill was asked for', message: 'Ramil Tagumpay asks for Amlodipine, 5 mg.', kind: 'requests', link: '/doctor/requests' },
  ]);
  return { patient: `ligaya${DOMAIN}`, patientInACall: `belinda${DOMAIN}`, doctor: `magbanua${DOMAIN}` };
}
