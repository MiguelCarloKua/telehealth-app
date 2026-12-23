// LinKod runs on Philippine time, wherever the server or browser is.
// A visit is stored as a day plus a "HH:mm" time, both in that time zone.
export const TIME_ZONE = 'Asia/Manila';
const OFFSET = '+08:00';
const MINUTE = 60_000;

const keyFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
const clockFormat = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export const isDayKey = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);
export const isTime = (value: unknown): value is string => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** "2026-06-10" for the Philippine day that contains this moment. */
export const dayKey = (date: Date | string) => keyFormat.format(new Date(date));
/** "14:30" on a Philippine clock. */
export const clock = (date: Date | string) => clockFormat.format(new Date(date));
export const startOfDay = (key: string) => new Date(`${key}T00:00:00${OFFSET}`);
export const at = (key: string, time: string) => new Date(`${key}T${time}:00${OFFSET}`);
export const addDays = (key: string, days: number) =>
  new Date(Date.parse(`${key}T00:00:00Z`) + days * 24 * 60 * MINUTE).toISOString().slice(0, 10);
export const weekday = (key: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long' }).format(new Date(`${key}T00:00:00Z`));
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / (24 * 60 * MINUTE));

export const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const fromMinutes = (total: number) =>
  `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;

/** "13:30" becomes "1:30 PM". */
export function timeText(time: string) {
  const total = toMinutes(time);
  const hour = Math.floor(total / 60);
  return `${hour % 12 || 12}:${String(total % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

const part = (key: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(new Date(`${key}T00:00:00Z`));
export const shortWeekday = (key: string) => part(key, { weekday: 'short' });
export const dayNumber = (key: string) => String(Number(key.slice(8)));
export const monthName = (key: string) => part(key, { month: 'long' });
/** "Wed 10 June", with the year when it is not this year. */
export function dayText(key: string, now: Date = new Date()) {
  const year = key.slice(0, 4) === dayKey(now).slice(0, 4) ? '' : ` ${key.slice(0, 4)}`;
  return `${shortWeekday(key)} ${dayNumber(key)} ${monthName(key)}${year}`;
}
/** "Wednesday, 10 June 2026" */
export const longDayText = (key: string) => `${weekday(key)}, ${dayNumber(key)} ${monthName(key)} ${key.slice(0, 4)}`;
/** "Today", "Tomorrow", "Yesterday" or "Wed 10 June" */
export function relativeDay(key: string, now: Date = new Date()) {
  const days = daysBetween(dayKey(now), key);
  return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days === -1 ? 'Yesterday' : dayText(key, now);
}
export function greeting(now: Date = new Date()) {
  const hour = Number(clock(now).slice(0, 2));
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}
