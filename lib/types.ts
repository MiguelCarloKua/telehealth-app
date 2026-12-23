import type { Slot, Hours } from './slots.ts';
import type { VisitStatus } from './visits.ts';

export interface Face { hair: 'short' | 'bun' | 'side' | 'curly' | 'long'; skin: string; bg: string; shirt: string; glasses?: boolean }
export interface Person { id: string; first: string; last: string; image: string | null; face: Face | null }
export interface DoctorCard extends Person {
  specialty: string; years: number; bio: string; treats: string[]; place: string | null; km: number | null;
  next: Slot | null; rating: { average: number; count: number } | null;
}
export interface Visit {
  id: string; date: string; startTime: string; endTime: string; status: VisitStatus; type: 'video' | 'live_chat';
  reason: string; note: string; doctor: Person & { specialty: string }; patient: Person;
  hasSummary: boolean; undoUntil: string | null; room: string | null;
}
export interface Note {
  id: string; visitId: string | null; doctor: Person & { specialty: string }; written: string;
  complaint: string; findings: string; diagnosis: string; advice: string; followUp: string | null;
}
export interface Medicine { name: string; dosage: string; frequency: string; duration: string; instructions: string }
export interface Prescription { id: string; visitId: string | null; doctor: Person & { specialty: string }; issued: string; status: string; medicines: Medicine[] }
export type Approval = 'waiting' | 'approved' | 'declined';
/** What an admin sees about a doctor. Nothing about their patients. */
export interface Applicant extends Person {
  license: string; specialty: string; email: string; phone: string; years: number; place: string | null; joined: string;
  approval: Approval; note: string; decided: { on: string; by: string } | null; visitsAhead: number;
}
export interface Me extends Person {
  approval: Approval | null; approvalNote: string;
  role: 'patient' | 'doctor' | 'admin'; email: string; phone: string;
  height: number | null; weight: number | null; bloodType: string | null; allergies: string[]; conditions: string[]; area: string | null; onboarded: boolean;
  specialty: string; bio: string; years: number; license: string; treats: string[]; hours: Hours[]; blocked: string[];
}
export interface PatientFile extends Person {
  email: string; phone: string; birthday: string | null; gender: string; height: number | null; weight: number | null;
  bloodType: string | null; allergies: string[]; conditions: string[]; visits: Visit[]; notes: Note[]; prescriptions: Prescription[];
}
export interface ChatMessage { id: string; mine: boolean; name: string; text: string; sent: string }
export interface Notice { id: string; title: string; message: string; sent: string }
export interface AiMessage { role: 'user' | 'assistant'; content: string; kind: 'text' | 'match' | 'urgent' | 'crisis'; doctor: DoctorCard | null; matched: string[]; offline: boolean }
