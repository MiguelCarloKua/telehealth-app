import { timingSafeEqual } from 'node:crypto';
import connectDB from '@/lib/db';
import { passwordProblem } from '@/lib/password';
import { HttpError, route } from '@/lib/server/http';
import { address, limit } from '@/lib/server/limit';
import { seed } from '@/lib/server/seed';

/**
 * Fills the database with sample accounts. Off unless SEED_SECRET is set, and the request must carry it.
 * Real accounts are left alone unless ?everything=yes is added, which empties the database first.
 */
export const POST = route(async (request) => {
  const secret = process.env.SEED_SECRET ?? '';
  const sent = request.headers.get('x-seed-secret') ?? '';
  const a = Buffer.from(secret), b = Buffer.from(sent);
  await limit(`seed|${address(request)}`, 20, 15);
  if (secret.length < 16 || a.length !== b.length || !timingSafeEqual(a, b)) throw new HttpError(404, 'Not found.');
  const password = process.env.DEMO_PASSWORD;
  if (passwordProblem(password)) throw new HttpError(400, 'Set DEMO_PASSWORD to at least 8 characters, with a letter and a number.');
  await connectDB();
  return seed(password!, request.nextUrl.searchParams.get('everything') === 'yes');
});
