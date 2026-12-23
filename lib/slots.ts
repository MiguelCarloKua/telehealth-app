import { addDays, at, dayKey, fromMinutes, isDayKey, isTime, toMinutes, weekday } from './time.ts';

export const SLOT_MINUTES = 30;
/** How far ahead a visit can be booked. */
export const BOOKING_DAYS = 28;

export interface Hours { dayOfWeek: string; startTime: string; endTime: string }
export interface Taken { date: string; startTime: string; endTime: string }
export interface Availability { hours: Hours[]; blocked: string[]; taken: Taken[] }
export interface Slot { date: string; startTime: string }

/** Older records keep time off as full timestamps. */
export const blockedDay = (value: string) => (isDayKey(value) ? value : Number.isNaN(Date.parse(value)) ? '' : dayKey(value));

/** Free start times on one day: inside the doctor's hours, not on time off, not booked and not in the past. */
export function freeTimes({ hours, blocked, taken }: Availability, date: string, now: Date): string[] {
  if (blocked.some((value) => blockedDay(value) === date)) return [];
  const name = weekday(date);
  const busy = taken.filter((visit) => visit.date === date).map((visit) => {
    const start = toMinutes(visit.startTime);
    return [start, Math.max(start + SLOT_MINUTES, isTime(visit.endTime) ? toMinutes(visit.endTime) : 0)];
  });
  const free = new Set<string>();
  for (const { dayOfWeek, startTime, endTime } of hours) {
    if (dayOfWeek !== name || !isTime(startTime) || !isTime(endTime)) continue;
    for (let start = toMinutes(startTime); start + SLOT_MINUTES <= toMinutes(endTime); start += SLOT_MINUTES) {
      const time = fromMinutes(start);
      if (at(date, time) <= now) continue;
      if (busy.some(([from, to]) => start < to && start + SLOT_MINUTES > from)) continue;
      free.add(time);
    }
  }
  return [...free].sort();
}

export function freeDays(availability: Availability, now: Date, days = BOOKING_DAYS, from = dayKey(now)) {
  return Array.from({ length: days }, (_, i) => addDays(from, i)).map((date) => ({ date, times: freeTimes(availability, date, now) }));
}

export function nextFree(availability: Availability, now: Date, from = dayKey(now)): Slot | null {
  const day = freeDays(availability, now, BOOKING_DAYS, from).find(({ times }) => times.length);
  return day ? { date: day.date, startTime: day.times[0] } : null;
}

export const isFree = (availability: Availability, slot: Slot, now: Date) =>
  slot.date <= addDays(dayKey(now), BOOKING_DAYS) && freeTimes(availability, slot.date, now).includes(slot.startTime);
