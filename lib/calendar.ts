import { at } from './time.ts';

const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
const safe = (text: string) => text.replace(/[\r\n]+/g, ' ').replace(/([\\;,])/g, '\\$1');
/** Lines over 75 bytes continue on the next one, after a space. */
function fold(line: string) {
  const out: string[] = []; let part = '';
  for (const letter of line) { if (new TextEncoder().encode(part + letter).length > 73) { out.push(part); part = letter; } else part += letter; }
  return [...out, part].join('\r\n ');
}
/** One visit as a calendar file. Why the patient is going is left out, because calendars are often shared. */
export function calendarFile({ id, date, startTime, endTime, title, details }: { id: string; date: string; startTime: string; endTime: string; title: string; details: string }, now: Date) {
  return `${['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LinKod//Visits//EN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:${id}@linkod`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(at(date, startTime))}`, `DTEND:${stamp(at(date, endTime))}`,
    `SUMMARY:${safe(title)}`, `DESCRIPTION:${safe(details)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT15M', `DESCRIPTION:${safe(title)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n')}\r\n`;
}
