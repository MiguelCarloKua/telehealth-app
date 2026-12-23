// Sample people for the demo. All of them are made up, and their portraits are drawn.
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { Model } from 'mongoose';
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
import { addDays, at, clock, dayKey, fromMinutes, startOfDay, toMinutes, weekday } from '@/lib/time';
import type { Face } from '@/lib/types';

const DOMAIN = '@linkod.example';
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const face = (hair: Face['hair'], skin: string, bg: string, shirt: string, glasses = false): Face => ({ hair, skin, bg, shirt, glasses });

const DOCTORS = [
  { first: 'Bayani', last: 'Magbanua', specialty: 'Family Medicine', years: 9, area: 'Grace Park', treats: ['fever', 'headache', 'flu', 'cough', 'sore throat', 'checkup', 'high blood pressure'], days: [...WEEKDAYS, 'Saturday'], hours: ['09:00', '17:00'], face: face('side', '#C98F5E', '#BCD2FF', '#1E40AF', true), bio: 'Sees whole families, from first fevers to yearly checkups.' },
  { first: 'Hiraya', last: 'Dimasupil', specialty: 'Internal Medicine', years: 8, area: 'Sangandaan', treats: ['fatigue', 'diabetes', 'checkup', 'high blood pressure', 'fever'], days: ['Monday', 'Tuesday', 'Thursday'], hours: ['09:30', '15:00'], face: face('bun', '#E0AD7F', '#D6E3FC', '#0F766E'), bio: 'Helps adults manage long-term conditions.' },
  { first: 'Amihan', last: 'Lualhati', specialty: 'Neurology', years: 14, area: 'Tugatog', treats: ['headache', 'migraine', 'dizziness', 'numbness'], days: ['Monday', 'Wednesday', 'Friday'], hours: ['13:00', '17:00'], face: face('long', '#CF9868', '#C9DAFB', '#7C2D12'), bio: 'Focuses on migraine and headaches that keep coming back.' },
  { first: 'Tala', last: 'Marasigan', specialty: 'Dermatology', years: 11, area: 'Karuhatan', treats: ['rash', 'eczema', 'allergy', 'acne', 'itch'], days: ['Tuesday', 'Wednesday', 'Saturday'], hours: ['14:00', '18:00'], face: face('curly', '#B97F50', '#DCE7FD', '#1E40AF'), bio: 'Treats skin problems for children and adults.' },
  { first: 'Crisanto', last: 'Villaluna', specialty: 'Cardiology', years: 21, area: 'Diliman', treats: ['palpitations', 'high blood pressure', 'heart checkup'], days: ['Tuesday', 'Thursday'], hours: ['08:00', '12:00'], face: face('short', '#D9A675', '#C4D7FB', '#334155'), bio: 'Follows up blood pressure and heart rhythm problems.' },
  { first: 'Mayumi', last: 'Katigbak', specialty: 'Pediatrics', years: 12, area: 'Sampaloc', treats: ['children', 'child', 'baby', 'vaccination', 'fever', 'colds'], days: WEEKDAYS, hours: ['10:00', '16:00'], face: face('long', '#E0AD7F', '#BCD2FF', '#9D174D', true), bio: 'Sees babies, children and teenagers.' },
  { first: 'Dakila', last: 'Pangilinan', specialty: 'Orthopedics', years: 17, area: 'Ortigas Center', treats: ['back pain', 'knee', 'shoulder', 'joint', 'sprain'], days: ['Monday', 'Thursday', 'Friday'], hours: ['08:00', '14:00'], face: face('curly', '#A9713F', '#D6E3FC', '#334155', true), bio: 'Helps with joints, old injuries and back pain.' },
  { first: 'Luningning', last: 'Abad', specialty: 'Psychiatry', years: 10, area: 'Poblacion', treats: ['anxiety', 'stress', 'insomnia', 'depression', 'sleep'], days: ['Tuesday', 'Wednesday', 'Friday'], hours: ['11:00', '19:00'], face: face('bun', '#C98F5E', '#C9DAFB', '#0F766E', true), bio: 'Works with adults on anxiety, sleep and low mood.' },
];
const PATIENTS = [
  { first: 'Ligaya', last: 'Manalastas', born: '1994-02-14', gender: 'female', area: 'Grace Park', height: 158, weight: 54, blood: 'O+', allergies: ['Penicillin'], conditions: ['Eczema'], face: face('long', '#D9A06F', '#FFBE2E', '#C2410C') },
  { first: 'Ramil', last: 'Tagumpay', born: '1971-08-03', gender: 'male', area: 'Tugatog', height: 169, weight: 78, blood: 'B+', allergies: [], conditions: ['High blood pressure'], face: face('short', '#C48A58', '#FFE1A3', '#334155') },
  { first: 'Belinda', last: 'Maralit', born: '1986-11-21', gender: 'female', area: 'Karuhatan', height: 155, weight: 61, blood: 'A+', allergies: ['Shrimp'], conditions: [], face: face('bun', '#D9A06F', '#FFE1A3', '#9D174D') },
  { first: 'Junjun', last: 'Bulaklak', born: '2001-05-09', gender: 'male', area: 'Sampaloc', height: 172, weight: 66, blood: null, allergies: [], conditions: ['Asthma'], face: face('curly', '#B97F50', '#FFE1A3', '#166534') },
];

/** Removes the sample accounts and what belongs to them. `everything` empties the whole database. */
async function clear(everything: boolean) {
  const people = await User.find(everything ? {} : { email: { $regex: `${DOMAIN.replace('.', '\\.')}$` } }).distinct('_id');
  const own = everything ? {} : { $or: [{ doctor: { $in: people } }, { patient: { $in: people } }] };
  const visits = await Appointment.find(own).distinct('_id');
  const remove = (model: Model<unknown>, filter: Record<string, unknown>) => model.deleteMany(filter);
  await Promise.all([
    remove(ConsultationMessage, everything ? {} : { appointment: { $in: visits } }), remove(ClinicalNote, own), remove(Prescription, own), remove(Rating, own),
    remove(Notification, everything ? {} : { user: { $in: people } }), remove(AIConversation, everything ? {} : { patient: { $in: people } }),
  ]);
  await Appointment.deleteMany(own);
  await User.deleteMany({ _id: { $in: people } });
}

export async function seed(plainPassword: string, everything: boolean) {
  await clear(everything);
  await Promise.all([Appointment.init(), User.init(), Rating.init()]);
  const password = await bcrypt.hash(plainPassword, 10);
  const doctors = await Doctor.insertMany(DOCTORS.map((d, i) => {
    const area = findArea(d.area)!;
    return {
      firstname: d.first, lastname: d.last, email: `${d.last.toLowerCase()}${DOMAIN}`, phoneNumber: `+63000000010${i}`, role: 'doctor', password, face: d.face,
      licenseNumber: `SAMPLE-${i + 1}`, specialty: d.specialty, experience: d.years, approval: 'approved', bio: d.bio, expertiseTags: d.treats,
      // Clinics sit a little away from the middle of their area
      location: { barangay: area.name, city: area.city, coordinates: { lat: area.lat + 0.006, lng: area.lng + 0.005 * (i % 2 ? -1 : 1) } },
      availableSlots: d.days.map((dayOfWeek) => ({ dayOfWeek, startTime: d.hours[0], endTime: d.hours[1] })),
    };
  }));
  // One new doctor for an admin to check
  await Doctor.create({ firstname: 'Sinag', lastname: 'Malaya', email: `malaya${DOMAIN}`, phoneNumber: '+630000000109', role: 'doctor', password, face: face('side', '#D9A675', '#C9DAFB', '#166534'), licenseNumber: 'SAMPLE-9', specialty: 'Pulmonology', experience: 0, approval: 'waiting' });
  const patients = await Patient.insertMany(PATIENTS.map((p, i) => ({
    firstname: p.first, lastname: p.last, email: `${p.first.toLowerCase()}${DOMAIN}`, phoneNumber: `+63000000020${i}`, role: 'patient', password, face: p.face,
    dateOfBirth: new Date(`${p.born}T00:00:00Z`), gender: p.gender, height: p.height, weight: p.weight, bloodType: p.blood, allergies: p.allergies, medicalHistory: p.conditions, area: p.area,
  })));
  const [magbanua, , , marasigan] = doctors;
  const [ligaya, ramil, belinda, junjun] = patients;

  const now = new Date(), today = dayKey(now);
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
      doctor: doctor._id, patient: patient._id, scheduledDate: startOfDay(date), startTime, endTime: fromMinutes(toMinutes(startTime) + 30), status, type, reason, notes, room: `linkod-${randomUUID()}`,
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
  await Notification.insertMany([
    { user: ligaya._id, title: 'Visit booked', message: 'You’re seeing Dr. Magbanua at 10:00 AM.', type: 'appointment' },
    { user: belinda._id, title: 'Your doctor is ready', message: 'Dr. Magbanua has started your visit. You can join now.', type: 'appointment' },
    { user: magbanua._id, title: 'New visit', message: 'Ligaya Manalastas booked 10:00 AM.', type: 'appointment' },
  ]);
  return { patient: `ligaya${DOMAIN}`, patientInACall: `belinda${DOMAIN}`, doctor: `magbanua${DOMAIN}` };
}
