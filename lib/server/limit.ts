import connectDB from '@/lib/db';
import { LoginAttempt } from '@/lib/models/LoginAttempt';
import { HttpError } from './http';

/** Counts one use of `key` and refuses once there have been more than `max` in the time window. Kept in the database so it holds across servers. */
export async function limit(key: string, max: number, minutes: number, message = `Too many tries. Wait ${minutes} minutes and try again.`) {
  await connectDB();
  const now = new Date();
  await LoginAttempt.deleteOne({ key, expiresAt: { $lte: now } });
  const row = await LoginAttempt.findOneAndUpdate({ key }, { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(now.getTime() + minutes * 60_000) } }, { upsert: true, returnDocument: 'after' });
  if (row.count <= max) return;
  // Logged once per window, without the email or address.
  if (row.count === max + 1) console.warn(`[security] limit reached: ${key.split('|')[0]}`);
  throw new HttpError(429, message);
}
export const forget = (key: string) => LoginAttempt.deleteOne({ key });
export const address = (request: Request) => request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
