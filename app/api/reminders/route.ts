import { createHash, timingSafeEqual } from 'node:crypto';
import connectDB from '@/lib/db';
import { HttpError, route } from '@/lib/server/http';
import { address, limit } from '@/lib/server/limit';
import { runReminders } from '@/lib/server/reminders';

export const dynamic = 'force-dynamic';
const digest = (text: string) => createHash('sha256').update(text).digest();

/** For a scheduler, every 5 to 15 minutes. Off unless CRON_SECRET is set, and it only ever answers with counts. */
const run = route(async (request) => {
  const secret = process.env.CRON_SECRET ?? '', sent = request.headers.get('authorization') ?? '';
  if (secret.length < 16 || !timingSafeEqual(digest(`Bearer ${secret}`), digest(sent))) {
    await limit(`reminders|${address(request)}`, 20, 15);
    throw new HttpError(404, 'Not found.');
  }
  await connectDB();
  return runReminders();
});
export { run as GET, run as POST };
