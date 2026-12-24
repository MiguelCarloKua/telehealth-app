// Turns database records into the exact fields a screen needs, so nothing private is sent by accident.
import type { Types } from 'mongoose';
import '@/lib/models/User';
import { Doctor } from '@/lib/models/Doctor';
import { Patient } from '@/lib/models/Patient';
import { dayKey } from '@/lib/time';
import { UNDO_MINUTES } from '@/lib/visits';
import type { VisitStatus } from '@/lib/visits';
import type { Hours, Pause } from '@/lib/slots';
import type { Approval, Face, Note, Person, Prescription, Relation, Visit, VisitType } from '@/lib/types';

export interface UserRow {
  _id: Types.ObjectId; firstname: string; lastname: string; email: string; phoneNumber: string; role: 'patient' | 'doctor' | 'admin';
  profileImage?: string | null; face?: Face | null; closedAt?: Date | null; password: string;
  specialty?: string; experience?: number; bio?: string; licenseNumber?: string; approval?: Approval; approvalNote?: string; approvalLog?: { status: string; at: Date; byName: string }[]; createdAt?: Date; expertiseTags?: string[];
  availableSlots?: Hours[]; blockedDates?: string[]; location?: { barangay?: string; city?: string; coordinates?: { lat?: number; lng?: number } };
  dateOfBirth?: Date; gender?: string; height?: number; weight?: number; bloodType?: string | null; allergies?: string[]; medicalHistory?: string[]; area?: string | null;
  emailConfirmedAt?: Date | null; prefs?: unknown; guardian?: Types.ObjectId | null; relation?: Relation | null; savedDoctors?: Types.ObjectId[];
  languages?: string[]; fee?: number | null; offers?: VisitType[]; buffer?: number; pause?: Pause | null; licenseExpires?: string | null;
}
export interface VisitRow {
  _id: Types.ObjectId; doctor: UserRow | null; patient: UserRow | null; scheduledDate: Date; startTime: string; endTime: string;
  status: VisitStatus; type: VisitType; reason: string; notes?: string; room?: string; cancelledAt?: Date; cancelledBy?: Types.ObjectId; fee?: number | null; createdAt?: Date; timeSetAt?: Date;
}
interface NoteRow { _id: Types.ObjectId; appointment?: Types.ObjectId | null; doctor: UserRow | null; createdAt: Date; chiefComplaint: string; clinicalFindings: string; diagnosis: string; recommendations: string; followUpDate?: Date }
interface PrescriptionRow { _id: Types.ObjectId; appointment?: Types.ObjectId | null; doctor: UserRow | null; issuedDate: Date; status: string; medications: { _id: Types.ObjectId; ended?: string | null; name: string; dosage: string; frequency: string; duration: string; instructions?: string }[] }

const FACE = 'firstname lastname profileImage face';
export const withDoctor = { path: 'doctor', model: Doctor, select: `${FACE} specialty` };
export const withPatient = { path: 'patient', model: Patient, select: `${FACE} guardian` };

export const person = (row: UserRow | null): Person => row
  ? { id: String(row._id), first: row.firstname, last: row.lastname, image: row.profileImage || null, face: row.face ?? null }
  : { id: '', first: 'Closed', last: 'account', image: null, face: null };
export const doctorPerson = (row: UserRow | null) => ({ ...person(row), specialty: row?.specialty ?? '' });

export function visit(row: VisitRow, viewer: string, summaries: Set<string>): Visit {
  const undo = row.status === 'cancelled' && row.cancelledAt && String(row.cancelledBy) === viewer
    ? new Date(row.cancelledAt.getTime() + UNDO_MINUTES * 60_000).toISOString() : null;
  return {
    id: String(row._id), date: dayKey(row.scheduledDate), startTime: row.startTime, endTime: row.endTime, status: row.status, type: row.type,
    reason: row.reason, note: row.notes ?? '', doctor: doctorPerson(row.doctor), patient: person(row.patient),
    fee: row.fee ?? null, own: String(row.patient?._id) === viewer,
    hasSummary: summaries.has(String(row._id)), undoUntil: undo,
    room: row.status === 'in_progress' && row.type === 'video' && row.room ? `https://${process.env.VIDEO_HOST || 'meet.jit.si'}/${row.room}` : null,
  };
}
export const note = (row: NoteRow): Note => ({
  id: String(row._id), visitId: row.appointment ? String(row.appointment) : null, doctor: doctorPerson(row.doctor), written: dayKey(row.createdAt),
  complaint: row.chiefComplaint, findings: row.clinicalFindings, diagnosis: row.diagnosis, advice: row.recommendations, followUp: row.followUpDate ? dayKey(row.followUpDate) : null,
});
export const prescription = (row: PrescriptionRow): Prescription => ({
  id: String(row._id), visitId: row.appointment ? String(row.appointment) : null, doctor: doctorPerson(row.doctor), issued: dayKey(row.issuedDate), status: row.status,
  medicines: row.medications.map((m) => ({ id: String(m._id), ended: m.ended ?? null, name: m.name, dosage: m.dosage, frequency: m.frequency, duration: m.duration, instructions: m.instructions ?? '' })),
});
