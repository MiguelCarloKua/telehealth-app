import { at } from './time.ts';

export type VisitStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled' | 'rescheduled';
/**
 * upcoming: more than ten minutes away. waiting: the waiting room is open.
 * live: the doctor has started. finished, cancelled: as named. missed: the time passed and nobody started it.
 */
export type VisitState = 'upcoming' | 'waiting' | 'live' | 'finished' | 'missed' | 'cancelled';
export const JOIN_EARLY_MINUTES = 10;
export const UNDO_MINUTES = 10;
/** A visit the doctor forgot to end stops being live after this long. */
const LIVE_LIMIT_MINUTES = 180;

export interface VisitTimes { date: string; startTime: string; endTime: string; status: VisitStatus }
export const isActive = (status: VisitStatus) => status === 'scheduled' || status === 'rescheduled' || status === 'in_progress';

export function visitState(visit: VisitTimes, now: Date): VisitState {
  if (visit.status === 'cancelled') return 'cancelled';
  if (visit.status === 'completed') return 'finished';
  const end = at(visit.date, visit.endTime).getTime();
  if (visit.status === 'in_progress') return now.getTime() > end + LIVE_LIMIT_MINUTES * 60_000 ? 'finished' : 'live';
  if (now.getTime() >= end) return 'missed';
  return now.getTime() >= at(visit.date, visit.startTime).getTime() - JOIN_EARLY_MINUTES * 60_000 ? 'waiting' : 'upcoming';
}
export const minutesUntil = (visit: VisitTimes, now: Date) => Math.ceil((at(visit.date, visit.startTime).getTime() - now.getTime()) / 60_000);

/** How far through a course of medicine someone is, when the length can be read ("14 days", "2 weeks"). */
export function courseProgress(duration: string, issued: string, today: string) {
  const match = /(\d+)\s*(day|week|month)/i.exec(duration);
  if (!match) return null;
  const total = Number(match[1]) * { day: 1, week: 7, month: 30 }[match[2].toLowerCase() as 'day' | 'week' | 'month'];
  const day = Math.round((Date.parse(today) - Date.parse(issued)) / 86_400_000) + 1;
  return total > 0 && day > 0 ? { day, total, over: day > total } : null;
}
export const bmi = (height?: number | null, weight?: number | null) => (height && weight ? (weight / (height / 100) ** 2).toFixed(1) : null);
