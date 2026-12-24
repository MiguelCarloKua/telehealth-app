import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { User } from '@/lib/models/User';
import { HttpError, readBody, route, text } from '@/lib/server/http';
import { address, forget, limit } from '@/lib/server/limit';
import { cookieRules, startSession } from '@/lib/server/session';
import { issueToken } from '@/lib/server/tokens';
import { hasTwoStep } from '@/lib/server/twostep';

// Compared against when the email is unknown, so both cases take the same time.
const NOBODY = bcrypt.hashSync('no account has this password', 10);

export const POST = route(async (request) => {
  const body = await readBody(request);
  const email = text(body, 'email', 'Your email', { max: 200 }).toLowerCase();
  if (typeof body.password !== 'string' || !body.password) throw new HttpError(400, 'Your password is missing.');

  const key = `login|${address(request)}|${email}`;
  await limit(key, 8, 15);
  // An address can be faked, so each account also has its own, higher limit.
  await limit(`account|${email}`, 50, 15);

  const user = await User.findOne({ email, closedAt: null, guardian: null }).select('password role');
  const right = await bcrypt.compare(body.password, user?.password ?? NOBODY);
  if (!user || !right) throw new HttpError(401, 'That email and password don’t match.');
  await forget(key);
  const id = String(user._id);
  if (await hasTwoStep(id)) {
    // Nobody is logged in yet. This cookie only allows trying a code, for ten minutes.
    (await cookies()).set('linkod_step', await issueToken(id, 'login', 10), cookieRules(600));
    return { step: 'code' };
  }
  await startSession(id);
  return { role: user.role };
});
