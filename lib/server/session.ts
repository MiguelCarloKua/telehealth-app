import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import { User } from '@/lib/models/User';
import { HttpError } from './http';

export type Role = 'patient' | 'doctor';
export interface Session { id: string; role: Role; first: string; last: string }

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
  const user = await User.findById(id).select('role firstname lastname closedAt +sessionToken')
    .lean<{ role: Role; firstname: string; lastname: string; closedAt?: Date; sessionToken?: string }>();
  if (!user?.sessionToken || user.closedAt || !same(user.sessionToken, hash(token))) return null;
  return { id, role: user.role, first: user.firstname, last: user.lastname };
}

export async function requireSession(role?: Role): Promise<Session> {
  const session = await getSession();
  if (!session) throw new HttpError(401, 'Please log in again.');
  if (role && session.role !== role) throw new HttpError(403, 'This is not available to your account.');
  return session;
}

export async function endSession() {
  const session = await getSession();
  if (session) await User.updateOne({ _id: session.id }, { sessionToken: null });
  (await cookies()).delete(COOKIE);
}
