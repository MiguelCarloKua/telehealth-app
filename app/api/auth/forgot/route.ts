import { after } from 'next/server';
import { User } from '@/lib/models/User';
import { sendReset } from '@/lib/server/emails';
import { readBody, route, text } from '@/lib/server/http';
import { address, limit } from '@/lib/server/limit';

/** The answer is the same, and takes the same time, whether or not the email has an account. */
export const POST = route(async (request) => {
  const email = text(await readBody(request), 'email', 'Your email', { max: 200 }).toLowerCase();
  await limit(`forgot|${address(request)}`, 10, 60, 'Too many tries from here. Try again in an hour.');
  after(async () => {
    try {
      await limit(`forgot-email|${email}`, 3, 60);
      const user = await User.findOne({ email, closedAt: null, guardian: null }).select('email').lean<{ _id: unknown; email: string }>();
      if (user) await sendReset(String(user._id), user.email);
    } catch { /* over the limit for this address, which nobody is told */ }
  });
});
