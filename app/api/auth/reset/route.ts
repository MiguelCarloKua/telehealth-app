import { User } from '@/lib/models/User';
import { HttpError, readBody, route } from '@/lib/server/http';
import { address, forget, limit } from '@/lib/server/limit';
import { notify } from '@/lib/server/notify';
import { newPassword } from '@/lib/server/password';
import { endAllSessions } from '@/lib/server/session';
import { dropTokens, redeemToken } from '@/lib/server/tokens';

/** Sets a new password from an emailed link, and logs out every device. It never logs anyone in, so two-step login still counts. */
export const POST = route(async (request) => {
  const body = await readBody(request);
  await limit(`reset|${address(request)}`, 20, 60, 'Too many tries from here. Try again in an hour.');
  const password = await newPassword(body.password); // checked first, so a weak one doesn't use up the link
  const found = await redeemToken('reset', body.token);
  const user = found && await User.findOneAndUpdate({ _id: found.user, closedAt: null, email: found.email }, [{ $set: { password: { $literal: password }, emailConfirmedAt: { $ifNull: ['$emailConfirmedAt', '$$NOW'] } } }], { updatePipeline: true }).select('_id').lean<{ _id: unknown }>();
  if (!found || !user) throw new HttpError(400, 'This link no longer works. Ask for a new one.');
  const id = String(user._id);
  await endAllSessions(id); await dropTokens(id); await forget(`account|${found.email}`);
  await notify(id, 'security', { title: 'Your password was changed', message: 'It was changed with a link sent to your email, and every device was logged out.', link: '/settings/security' });
});
