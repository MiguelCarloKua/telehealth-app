import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import { User } from '@/lib/models/User';
import { HttpError } from './http';

export type Role = 'patient' | 'doctor' | 'admin';
export interface Session { id: string; role: Role; first: string; last: string; approved: boolean }

const COOKIE = 'linkod_session';
const WEEK = 60 * 60 * 24 * 7;
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Logging in anywhere replaces the previous login, as the app has always done. */
export async function startSession(userId: string) {
  const token = randomBytes(32).toString('base64url');
  await User.updateOne({ _id: userId }, { sessionToken: hash(token) });
  (await cookies()).set(COOKIE, `${userId}.${token}`, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: WEEK, path: '/',
  });
}

export async function getSession(): Promise<Session | null> {
  const [id, token] = ((await cookies()).get(COOKIE)?.value ?? '').split('.');
  if (!token || !mongoose.isValidObjectId(id)) return null;
  await connectDB();
  const user = await User.findById(id).select('role firstname lastname closedAt approval +sessionToken')
    .lean<{ role: Role; firstname: string; lastname: string; closedAt?: Date; approval?: string; sessionToken?: string }>();
  if (!user?.sessionToken || user.closedAt || !same(user.sessionToken, hash(token))) return null;
  return { id, role: user.role, first: user.firstname, last: user.lastname, approved: user.role !== 'doctor' || user.approval === 'approved' };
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
  if (session) await User.updateOne({ _id: session.id }, { sessionToken: null });
  (await cookies()).delete(COOKIE);
}
