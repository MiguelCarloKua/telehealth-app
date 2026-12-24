import type { Visit } from './types.ts';

/** The booking page, filled in with what a past visit was about. */
export const againLink = (visit: Pick<Visit, 'doctor' | 'patient' | 'own' | 'type' | 'reason'>) =>
  `/patient/doctors?${new URLSearchParams({ doctor: visit.doctor.id, type: visit.type, reason: visit.reason, ...(visit.own ? {} : { for: visit.patient.id }) })}`;
