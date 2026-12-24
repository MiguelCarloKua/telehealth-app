import { User } from '@/lib/models/User';
import { EARLY, KINDS, LATE, MOTIONS, PARTS, settingsOf, TEXTS, THEMES, type Kind } from '@/lib/settings';
import { isTime, toMinutes } from '@/lib/time';
import { HttpError } from './http';
import type { Session } from './session';

type Body = Record<string, unknown>;
const bad = () => new HttpError(400, 'That setting is not valid.');
const part = (value: unknown): Body => { if (!value || typeof value !== 'object' || Array.isArray(value)) throw bad(); return value as Body; };
const only = (body: Body, keys: readonly string[]) => { if (!Object.keys(body).length || Object.keys(body).some((key) => !keys.includes(key))) throw bad(); };
const yes = (value: unknown) => { if (typeof value !== 'boolean') throw bad(); return value; };
const from = (value: unknown, allowed: readonly string[]) => { if (!allowed.includes(value as string)) throw bad(); return value; };

/** Saves only what was sent, field by field, so two sections saved at once never undo each other. */
export async function saveSettings(session: Session, body: Body) {
  const set: Record<string, unknown> = {};
  only(body, ['notify', 'remind', 'doseTimes', 'privacy', 'look']);
  if (body.notify !== undefined) for (const [kind, value] of Object.entries(part(body.notify))) {
    const info = KINDS[session.role].find((item) => item.kind === (kind as Kind)), channels = part(value);
    only(channels, ['app', 'email']);
    if (!info || kind === 'security' || (info.fixed && channels.app !== undefined)) throw new HttpError(400, 'That can’t be switched off.');
    for (const [channel, on] of Object.entries(channels)) set[`prefs.notify.${info.kind}.${channel === 'app' ? 'app' : 'email'}`] = yes(on);
  }
  if (body.remind !== undefined) {
    if (session.role === 'admin' || !Array.isArray(body.remind) || body.remind.length > 2 || body.remind.some((lead) => ![...EARLY, ...LATE].includes(lead))) throw bad();
    set['prefs.remind'] = [...new Set(body.remind as number[])].sort((a, b) => b - a);
  }
  if (session.role === 'patient' && body.doseTimes !== undefined) {
    const given = part(body.doseTimes); only(given, PARTS);
    const times = PARTS.map((name) => given[name]);
    if (!times.every(isTime)) throw new HttpError(400, 'Fill in all four times.');
    if (times.some((time, i) => i && toMinutes(time) <= toMinutes(times[i - 1] as string))) throw new HttpError(400, 'Put the times in order: morning, noon, evening, bedtime.');
    set['prefs.doseTimes'] = Object.fromEntries(PARTS.map((name, i) => [name, times[i]]));
  } else if (body.doseTimes !== undefined) throw bad();
  if (body.privacy !== undefined) {
    const given = part(body.privacy); only(given, ['otherNotes', 'contact', 'ratingName']);
    if (session.role !== 'patient') throw bad();
    for (const key of ['otherNotes', 'contact', 'ratingName']) if (given[key] !== undefined) set[`prefs.privacy.${key}`] = yes(given[key]);
  }
  if (body.look !== undefined) {
    const given = part(body.look); only(given, ['theme', 'text', 'motion']);
    for (const [key, allowed] of [['theme', THEMES], ['text', TEXTS], ['motion', MOTIONS]] as const) if (given[key] !== undefined) set[`prefs.look.${key}`] = from(given[key], allowed);
  }
  const saved = await User.findOneAndUpdate({ _id: session.id }, { $set: set }, { returnDocument: 'after' }).select('prefs').lean<{ prefs: unknown }>();
  return settingsOf(session.role, saved?.prefs);
}
