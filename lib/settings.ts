// What each person can choose, what they start with, and how old accounts without any choices are read.
export type Role = 'patient' | 'doctor' | 'admin';
export type Kind = 'visits' | 'reminders' | 'medicines' | 'records' | 'openings' | 'requests' | 'doctors' | 'security';
export interface Channels { app: boolean; email: boolean }
/** `fixed` kinds always show in the app. Security messages also always go to email. */
export interface KindInfo { kind: Kind; label: string; about: string; fixed?: boolean; start: Channels }

const SECURITY: KindInfo = { kind: 'security', label: 'Account security', about: 'Password, email and login changes. These always reach you.', fixed: true, start: { app: true, email: true } };
export const KINDS: Record<Role, KindInfo[]> = {
  patient: [
    { kind: 'visits', label: 'Visits', about: 'Booked, moved or cancelled, and when your doctor is ready.', start: { app: true, email: false } },
    { kind: 'reminders', label: 'Visit reminders', about: 'Before a visit starts.', fixed: true, start: { app: true, email: true } },
    { kind: 'medicines', label: 'Medicine reminders', about: 'At the times you choose.', fixed: true, start: { app: true, email: false } },
    { kind: 'records', label: 'Records', about: 'New notes, prescriptions, refills and referrals.', start: { app: true, email: false } },
    { kind: 'openings', label: 'Openings', about: 'A time opens on a full day you’re waiting for.', start: { app: true, email: true } },
    SECURITY,
  ],
  doctor: [
    { kind: 'visits', label: 'Visits', about: 'Booked, moved or cancelled.', start: { app: true, email: false } },
    { kind: 'reminders', label: 'Visit reminders', about: 'Before a visit starts.', fixed: true, start: { app: true, email: false } },
    { kind: 'requests', label: 'Requests', about: 'Refills patients ask for, and referrals to you.', start: { app: true, email: false } },
    SECURITY,
  ],
  admin: [{ kind: 'doctors', label: 'Doctors', about: 'A doctor waits for a check, or a license runs out soon.', start: { app: true, email: false } }, SECURITY],
};

export const PARTS = ['morning', 'noon', 'evening', 'bedtime'] as const;
export type Part = (typeof PARTS)[number];
export const PART_NAMES: Record<Part, string> = { morning: 'Morning', noon: 'Noon', evening: 'Evening', bedtime: 'Bedtime' };

/** Minutes before a visit. */
export const EARLY = [2880, 1440, 720], LATE = [120, 60, 30];
export const leadText = (minutes: number) => ({ 2880: '2 days before', 1440: '1 day before', 720: '12 hours before', 120: '2 hours before', 60: '1 hour before', 30: '30 minutes before' })[minutes] ?? `${minutes} minutes before`;

export const THEMES = ['light', 'dark', 'system'] as const, TEXTS = ['normal', 'large', 'larger'] as const, MOTIONS = ['normal', 'less'] as const;
export interface Look { theme: (typeof THEMES)[number]; text: (typeof TEXTS)[number]; motion: (typeof MOTIONS)[number] }
export interface Privacy { otherNotes: boolean; contact: boolean; ratingName: boolean }
export interface Settings { notify: Partial<Record<Kind, Channels>>; remind: number[]; doseTimes: Record<Part, string>; privacy: Privacy; look: Look }

type Loose = Record<string, unknown>;
const object = (value: unknown): Loose => (value && typeof value === 'object' && !Array.isArray(value) ? value as Loose : {});
const pick = <T>(value: unknown, allowed: readonly T[], start: T) => (allowed.includes(value as T) ? value as T : start);
const flag = (value: unknown, start: boolean) => (typeof value === 'boolean' ? value : start);
const isClock = (value: unknown): value is string => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const START_TIMES: Record<Part, string> = { morning: '08:00', noon: '12:00', evening: '18:00', bedtime: '21:00' };

/** Fills in whatever was never chosen, so accounts from before settings existed work too. */
export function settingsOf(role: Role, stored: unknown): Settings {
  const all = object(stored), notify = object(all.notify), times = object(all.doseTimes), privacy = object(all.privacy), look = object(all.look);
  return {
    notify: Object.fromEntries(KINDS[role].map(({ kind, fixed, start }) => {
      const own = object(notify[kind]);
      return [kind, { app: fixed || flag(own.app, start.app), email: kind === 'security' || flag(own.email, start.email) }];
    })),
    remind: Array.isArray(all.remind) ? all.remind.filter((lead) => [...EARLY, ...LATE].includes(lead)) : role === 'doctor' ? [60] : [1440, 60],
    doseTimes: Object.fromEntries(PARTS.map((part) => [part, isClock(times[part]) ? times[part] : START_TIMES[part]])) as Record<Part, string>,
    privacy: { otherNotes: flag(privacy.otherNotes, true), contact: flag(privacy.contact, true), ratingName: flag(privacy.ratingName, false) },
    look: { theme: pick(look.theme, THEMES, 'system'), text: pick(look.text, TEXTS, 'normal'), motion: pick(look.motion, MOTIONS, 'normal') },
  };
}
