// Emails with a link that works once. The link's secret sits after the #, so it never reaches a server log or another site.
import { User } from '@/lib/models/User';
import { appUrl, mailReady, sendMail } from './mail';
import { issueToken } from './tokens';

export async function sendReset(user: string, email: string) {
  if (!mailReady()) return;
  const token = await issueToken(user, 'reset', 60, email);
  await sendMail({ to: email, subject: 'LinKod: choose a new password', text: `Someone asked for a new password for this LinKod account.\n\nChoose one here. The link works once, for 60 minutes:\n${appUrl()}/auth/reset#${token}\n\nIf it wasn’t you, ignore this email. Your password stays the same.` });
}
/** Also how an address is changed: the account keeps the old one until the link sent to the new one is opened. */
export async function sendConfirm(user: string, email: string) {
  if (!mailReady()) return false;
  // Someone else already uses this address. They get a hint, and the person asking sees nothing different.
  if (await User.exists({ email, _id: { $ne: user } })) return sendMail({ to: email, subject: 'LinKod: you already have an account', text: 'Someone tried to use this email for another LinKod account. Nothing changed. If it was you, log in with this email instead.' });
  const token = await issueToken(user, 'confirm', 24 * 60, email);
  return sendMail({ to: email, subject: 'LinKod: confirm your email', text: `Confirm that this is your email for LinKod.\n\nOpen this link. It works once, for 24 hours:\n${appUrl()}/auth/confirm#${token}\n\nIf you don’t have a LinKod account, ignore this email.` });
}
