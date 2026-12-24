import { createHash, randomBytes } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import { deviceName } from '@/lib/device';
import { Session as Login } from '@/lib/models/Session';
import { User } from '@/lib/models/User';
import { settingsOf, type Look, type Role } from '@/lib/settings';
import type { Device } from '@/lib/types';
import { HttpError } from './http';

export type { Role };
/** `login` is this device's own row, so "log out other devices" can leave it alone. */
export interface Session { id: string; role: Role; first: string; last: string; approved: boolean; login: string; look: Look }

const COOKIE = 'linkod_session';
const WEEK = 60 * 60 * 24 * 7;
const SEEN_EVERY = 5 * 60_000;
const MOST_DEVICES = 20;
export const hash = (token: string) => createHash('sha256').update(token).digest('hex');
export const cookieRules = (maxAge: number) => ({ httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, maxAge, path: '/' });

/** Logs this device in. Other devices stay logged in. */
export async function startSession(userId: string) {
  const token = randomBytes(32).toString('base64url');
  const device = deviceName((await headers()).get('user-agent'));
  await Login.create({ user: userId, token: hash(token), device, expiresAt: new Date(Date.now() + WEEK * 1000) });
  const old = await Login.find({ user: userId }).sort({ createdAt: -1 }).skip(MOST_DEVICES).select('_id').lean<{ _id: unknown }[]>();
  if (old.length) await Login.deleteMany({ _id: { $in: old.map(({ _id }) => _id) } });
  (await cookies()).set(COOKIE, `${userId}.${token}`, cookieRules(WEEK));
}

export async function getSession(): Promise<Session | null> {
  const [id, token] = ((await cookies()).get(COOKIE)?.value ?? '').split('.');
  if (!token || !mongoose.isValidObjectId(id)) return null;
  await connectDB();
  const now = new Date();
  // Looked up by hash, so the comparison gives nothing away about the real token.
  const login = await Login.findOne({ token: hash(token), user: id, expiresAt: { $gt: now } }).lean<{ _id: unknown; seenAt: Date }>();
  if (!login) return null;
  const user = await User.findById(id).select('role firstname lastname closedAt approval prefs guardian')
    .lean<{ role: Role; firstname: string; lastname: string; closedAt?: Date; approval?: string; prefs?: unknown; guardian?: unknown }>();
  if (!user || user.closedAt || user.guardian) return null;
  if (now.getTime() - login.seenAt.getTime() > SEEN_EVERY) await Login.updateOne({ _id: login._id }, { seenAt: now });
  return { id, role: user.role, first: user.firstname, last: user.lastname, approved: user.role !== 'doctor' || user.approval === 'approved', login: String(login._id), look: settingsOf(user.role, user.prefs).look };
}

/** Any account, including doctors who are not approved. Only for a person's own account and notifications. */
export async function requireAccount(): Promise<Session> {
  const session = await getSession();
  if (!session) throw new HttpError(401, 'Please log in again.');
  return session;
}
/** Use this everywhere else. Doctors who are not approved are refused, and so are admins unless the route is for them. */
export async function requireSession(role?: Role): Promise<Session> {
  const session = await requireAccount();
  if (!session.approved) throw new HttpError(403, 'You can do this once your license is approved.');
  if (session.role === 'admin' && role !== 'admin') throw new HttpError(403, 'This is not available to your account.');
  if (role && session.role !== role) throw new HttpError(403, 'This is not available to your account.');
  return session;
}

export async function endSession() {
  const session = await getSession();
  if (session) await Login.deleteOne({ _id: session.login });
  (await cookies()).delete(COOKIE);
}
/** Every device, this one included. Used when a password changes or an account closes. */
export const endAllSessions = (userId: string) => Login.deleteMany({ user: userId });
export const endOtherSessions = (session: Session) => Login.deleteMany({ user: session.id, _id: { $ne: session.login } });

export async function listDevices(session: Session): Promise<Device[]> {
  const rows = await Login.find({ user: session.id, expiresAt: { $gt: new Date() } }).sort({ seenAt: -1 }).lean<{ _id: unknown; device: string; createdAt: Date; seenAt: Date }[]>();
  return rows.map((row) => ({ id: String(row._id), name: row.device || 'A browser', since: row.createdAt.toISOString(), seen: row.seenAt.toISOString(), current: String(row._id) === session.login }))
    .sort((a, b) => Number(b.current) - Number(a.current));
}
