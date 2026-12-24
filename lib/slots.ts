import { addDays, at, dayKey, fromMinutes, isDayKey, isTime, toMinutes, weekday } from './time.ts';

export const SLOT_MINUTES = 30;
/** How far ahead a visit can be booked. */
export const BOOKING_DAYS = 28;

export interface Hours { dayOfWeek: string; startTime: string; endTime: string }
export interface Taken { date: string; startTime: string; endTime: string }
/** `buffer` is the rest between visits in minutes, `pause` a break every day, and `until` the last day a visit can be on. */
export interface Availability { hours: Hours[]; blocked: string[]; taken: Taken[]; buffer?: number; pause?: Pause | null; until?: string | null }
export interface Pause { startTime: string; endTime: string }
export interface Slot { date: string; startTime: string }

/** Older records keep time off as full timestamps. */
export const blockedDay = (value: string) => (isDayKey(value) ? value : Number.isNaN(Date.parse(value)) ? '' : dayKey(value));

/** Free start times on one day: inside the doctor's hours, not on time off or a break, not booked and not in the past. */
export function freeTimes({ hours, blocked, taken, buffer = 0, pause, until }: Availability, date: string, now: Date): string[] {
  if ((until && date > until) || blocked.some((value) => blockedDay(value) === date)) return [];
  const name = weekday(date), rest = pause && isTime(pause.startTime) && isTime(pause.endTime) ? [toMinutes(pause.startTime), toMinutes(pause.endTime)] : null;
  const busy = taken.filter((visit) => visit.date === date).map((visit) => {
    const start = toMinutes(visit.startTime);
    return [start, Math.max(start + SLOT_MINUTES, isTime(visit.endTime) ? toMinutes(visit.endTime) : 0)];
  });
  const free = new Set<string>();
  for (const { dayOfWeek, startTime, endTime } of hours) {
    if (dayOfWeek !== name || !isTime(startTime) || !isTime(endTime)) continue;
    const from = toMinutes(startTime), to = toMinutes(endTime);
    // A break splits the day, and times start fresh after it.
    const open = rest && rest[0] < to && rest[1] > from ? [[from, rest[0]], [rest[1], to]] : [[from, to]];
    for (const [first, last] of open) for (let start = first; start + SLOT_MINUTES <= last; start += SLOT_MINUTES + buffer) {
      const time = fromMinutes(start);
      if (at(date, time) <= now) continue;
      if (busy.some(([begins, ends]) => start < ends + buffer && start + SLOT_MINUTES + buffer > begins)) continue;
      free.add(time);
    }
  }
  return [...free].sort();
}
/** The doctor works that day, and every time left is booked. */
export const isFull = (availability: Availability, date: string, now: Date) =>
  !freeTimes(availability, date, now).length && freeTimes({ ...availability, taken: [] }, date, now).length > 0;

export function freeDays(availability: Availability, now: Date, days = BOOKING_DAYS, from = dayKey(now)) {
  return Array.from({ length: days }, (_, i) => addDays(from, i)).map((date) => ({ date, times: freeTimes(availability, date, now), full: isFull(availability, date, now) }));
}

export function nextFree(availability: Availability, now: Date, from = dayKey(now)): Slot | null {
  const day = freeDays(availability, now, BOOKING_DAYS, from).find(({ times }) => times.length);
  return day ? { date: day.date, startTime: day.times[0] } : null;
}

export const isFree = (availability: Availability, slot: Slot, now: Date) =>
  slot.date <= addDays(dayKey(now), BOOKING_DAYS) && freeTimes(availability, slot.date, now).includes(slot.startTime);
