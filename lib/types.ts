import type { Slot, Hours, Pause } from './slots.ts';
import type { Part, Role, Settings } from './settings.ts';
import type { FileKind } from './files.ts';
import type { VisitStatus } from './visits.ts';

export interface Face { hair: 'short' | 'bun' | 'side' | 'curly' | 'long'; skin: string; bg: string; shirt: string; glasses?: boolean }
export interface Person { id: string; first: string; last: string; image: string | null; face: Face | null }
export type VisitType = 'video' | 'live_chat';
export interface DoctorCard extends Person {
  specialty: string; years: number; bio: string; treats: string[]; place: string | null; km: number | null;
  next: Slot | null; rating: { average: number; count: number } | null;
  languages: string[]; fee: number | null; offers: VisitType[]; openDays: string[]; saved: boolean;
}
export interface Review { id: string; stars: number; text: string; name: string; month: string }
export interface DoctorProfile extends DoctorCard { hours: Hours[]; reviews: Review[]; spread: number[] }
export interface Visit {
  id: string; date: string; startTime: string; endTime: string; status: VisitStatus; type: VisitType;
  reason: string; note: string; doctor: Person & { specialty: string }; patient: Person;
  hasSummary: boolean; undoUntil: string | null; room: string | null; fee: number | null;
  /** False when the visit is for someone in the patient's family. */
  own: boolean;
}
export interface Note {
  id: string; visitId: string | null; doctor: Person & { specialty: string }; written: string;
  complaint: string; findings: string; diagnosis: string; advice: string; followUp: string | null;
}
export interface Medicine { name: string; dosage: string; frequency: string; duration: string; instructions: string }
export interface Prescription { id: string; visitId: string | null; doctor: Person & { specialty: string }; issued: string; status: string; medicines: (Medicine & { id: string; ended: string | null })[] }
export type Approval = 'waiting' | 'approved' | 'declined';
/** What an admin sees about a doctor. Nothing about their patients. */
export interface Applicant extends Person {
  license: string; expires: string | null; specialty: string; email: string; phone: string; years: number; place: string | null; joined: string;
  approval: Approval; note: string; decided: { on: string; by: string } | null; visitsAhead: number; hasHours: boolean;
}
export interface Me extends Person {
  approval: Approval | null; approvalNote: string;
  role: Role; email: string; phone: string; emailConfirmed: boolean; mailWorks: boolean;
  birthday: string | null; gender: string;
  height: number | null; weight: number | null; bloodType: string | null; allergies: string[]; conditions: string[]; area: string | null; onboarded: boolean;
  specialty: string; bio: string; years: number; license: string; expires: string | null; treats: string[]; hours: Hours[]; blocked: string[];
  languages: string[]; fee: number | null; buffer: number; pause: Pause | null; offers: VisitType[];
  settings: Settings; twoStep: { on: boolean; ready: boolean; codesLeft: number };
}
/** The few facts a doctor sees at a glance before a visit. */
export interface PatientGlance extends Person {
  height: number | null; weight: number | null; bloodType: string | null; allergies: string[]; conditions: string[];
  taking: string[]; lastSeen: { on: string; specialty: string } | null;
}
export interface PatientFile extends PatientGlance {
  email: string; phone: string; contact: string; birthday: string | null; gender: string; visits: Visit[]; notes: Note[]; prescriptions: Prescription[];
  /** True when the patient keeps other doctors' notes to themselves. */
  partial: boolean; documents: FileItem[]; referredBy: { doctor: string; reason: string } | null;
}
export interface FileItem { id: string; name: string; kind: FileKind; size: number; added: string; from: string | null; visitId: string | null; sharedWith: { doctor: Person; since: string }[] }
export interface ChatMessage { id: string; mine: boolean; name: string; text: string; sent: string; file: { id: string; name: string; kind: FileKind; gone: boolean } | null }
export interface Notice { id: string; title: string; message: string; sent: string; link: string | null }
export interface AiMessage { role: 'user' | 'assistant'; content: string; kind: 'text' | 'match' | 'urgent' | 'crisis'; doctor: DoctorCard | null; matched: string[]; offline: boolean }
export interface FamilyMember extends Person { relation: Relation; birthday: string; gender: string; height: number | null; weight: number | null; bloodType: string | null; allergies: string[]; conditions: string[] }
export type Relation = 'child' | 'parent' | 'other';
export interface CurrentMedicine extends Medicine {
  id: string; prescriptionId: string; doctor: Person & { specialty: string }; issued: string; ended: string | null; running: boolean;
  course: { day: number; total: number; over: boolean } | null; asNeeded: boolean;
  parts: Part[]; guessed: boolean; remind: boolean;
  today: Part[]; extraToday: number; week: { date: string; taken: number; due: number }[];
  refill: { status: 'waiting' | 'approved' | 'declined'; answer: string; asked: string } | null; canRefill: boolean;
}
export interface RefillItem { id: string; patient: Person; medicine: Medicine; note: string; asked: string; status: 'waiting' | 'approved' | 'declined'; answer: string; allergies: string[] }
export interface ReferralItem { id: string; from: Person & { specialty: string }; to: Person & { specialty: string }; patient: Person; reason: string; sent: string; status: 'sent' | 'booked' | 'dismissed' }
export interface Device { id: string; name: string; since: string; seen: string; current: boolean }
export interface Opened { id: string; doctor: string; what: 'glance' | 'file' | 'document'; name: string; at: string; times: number }
export interface Template { id: string; name: string; complaint: string; findings: string; diagnosis: string; advice: string }
export interface WaitingDay { id: string; doctor: Person & { specialty: string }; patient: Person; date: string; open: boolean }
