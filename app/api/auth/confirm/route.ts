import { User } from '@/lib/models/User';
import { sendMail } from '@/lib/server/mail';
import { HttpError, readBody, route } from '@/lib/server/http';
import { address, limit } from '@/lib/server/limit';
import { redeemToken } from '@/lib/server/tokens';

/** Confirms the address a link was sent to. Works without a login, because people open email on another device. */
export const POST = route(async (request) => {
  const { token } = await readBody(request), gone = new HttpError(400, 'This link no longer works. Log in and ask for a new one under Settings.');
  await limit(`confirm|${address(request)}`, 30, 60, 'Too many tries from here. Try again in an hour.');
  const found = await redeemToken('confirm', token);
  if (!found) throw gone;
  const before = await User.findOneAndUpdate({ _id: found.user, closedAt: null }, { $set: { email: found.email, emailConfirmedAt: new Date() } }).select('email').lean<{ email: string }>()
    .catch((error: { code?: number }) => { if (error.code === 11000) throw gone; throw error; });
  if (!before) throw gone;
  if (before.email !== found.email) await sendMail({ to: before.email, subject: 'LinKod: your email was changed', text: 'Your LinKod account now uses another email. If this wasn’t you, write to the people who run this LinKod.' });
});
