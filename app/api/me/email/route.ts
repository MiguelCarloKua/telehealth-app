import { User } from '@/lib/models/User';
import { sendConfirm } from '@/lib/server/emails';
import { HttpError, readBody, route, text } from '@/lib/server/http';
import { limit } from '@/lib/server/limit';
import { mailReady } from '@/lib/server/mail';
import { checkPassword } from '@/lib/server/password';
import { requireAccount } from '@/lib/server/session';

/** Sends a link to confirm the address on file, or a new one. A new one needs the password, and only counts once its link is opened. */
export const POST = route(async (request) => {
  const session = await requireAccount(), body = await readBody(request);
  const user = await User.findById(session.id).select('email emailConfirmedAt').lean<{ email: string; emailConfirmedAt?: Date }>();
  const email = body.email === undefined ? user!.email : text(body, 'email', 'The new email', { max: 200 }).toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'That email doesn’t look right.');
  if (!mailReady()) throw new HttpError(503, 'This server can’t send email yet, so your email can’t be confirmed or changed.');
  if (email !== user!.email) await checkPassword(session.id, body.password);
  else if (user!.emailConfirmedAt) throw new HttpError(409, 'Your email is already confirmed.');
  await limit(`email|${session.id}`, 5, 60, 'We already sent you several emails. Check your spam folder, or try again in an hour.');
  if (!(await sendConfirm(session.id, email))) throw new HttpError(502, 'We couldn’t send the email. Try again in a few minutes.');
});
