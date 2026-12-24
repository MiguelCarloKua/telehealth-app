import { cookies } from 'next/headers';
import connectDB from '@/lib/db';
import { User } from '@/lib/models/User';
import { HttpError, readBody, route } from '@/lib/server/http';
import { forget } from '@/lib/server/limit';
import { startSession } from '@/lib/server/session';
import { findToken, redeemToken } from '@/lib/server/tokens';
import { spendCode } from '@/lib/server/twostep';

/** The second step: a code from the app, or a recovery code. */
export const POST = route(async (request) => {
  const { code } = await readBody(request), jar = await cookies(), token = jar.get('linkod_step')?.value;
  await connectDB();
  const step = await findToken('login', token);
  if (!step) throw new HttpError(401, 'That took too long. Log in with your password again.');
  const id = String(step.user);
  if (!(await spendCode(id, code))) throw new HttpError(400, 'That code is not right. Codes change every 30 seconds, and each one works once.');
  if (!(await redeemToken('login', token))) throw new HttpError(401, 'Log in with your password again.');
  const user = await User.findOne({ _id: id, closedAt: null }).select('role').lean<{ role: string }>();
  if (!user) throw new HttpError(401, 'Log in with your password again.');
  await forget(`code|${id}`);
  jar.delete('linkod_step');
  await startSession(id);
  return { role: user.role };
});
