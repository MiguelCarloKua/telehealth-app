// Every notification goes through here, so what a person chose in Settings is always followed.
import { after } from 'next/server';
import { Notification } from '@/lib/models/Notification';
import { User } from '@/lib/models/User';
import { settingsOf, type Kind, type Role } from '@/lib/settings';
import { appUrl, mailReady, sendMail } from './mail';

/** `link` is a page under the person's own area, like "/appointments". `key` makes sure the same reminder is only made once. */
export interface Message { title: string; message: string; link?: string; key?: string }
interface Row { _id: unknown; role: Role; email: string; emailConfirmedAt?: Date | null; prefs?: unknown; guardian?: unknown; closedAt?: Date | null }
const load = (id: unknown) => User.findById(id).select('role email emailConfirmedAt prefs guardian closedAt').lean<Row>();

/** Family members have no login, so whoever looks after them is told instead. */
export async function notify(user: unknown, kind: Kind, { title, message, link = '', key }: Message): Promise<boolean> {
  let row = await load(user);
  if (row?.guardian) row = await load(row.guardian);
  if (!row || row.closedAt) return false;
  const chosen = settingsOf(row.role, row.prefs).notify[kind];
  if (!chosen) return false;
  // Only a confirmed address gets email. Security messages go to the address on file either way.
  const mail = chosen.email && mailReady() && (kind === 'security' || !!row.emailConfirmedAt);
  if (!chosen.app && !mail) return false;
  try {
    const made = await Notification.create({ user: row._id, title, message, kind, link: link && `/${row.role}${link}`, isRead: !chosen.app, ...(key ? { key } : {}), ...(mail ? { mail: 'waiting', mailText: message } : {}) });
    if (mail) after(() => deliver(made._id));
    return true;
  } catch (error) { if ((error as { code?: number }).code === 11000) return false; throw error; }
}

/** Sends the email for one notification. Claimed first, so two servers never send the same one. */
export async function deliver(id: unknown) {
  const row = await Notification.findOneAndUpdate({ _id: id, mail: 'waiting', mailTries: { $lt: 3 } }, { $set: { mail: 'sending' }, $inc: { mailTries: 1 } })
    .lean<{ _id: unknown; user: unknown; title: string; mailText: string; link?: string }>();
  if (!row) return false;
  const user = await load(row.user);
  const sent = !!user && !user.closedAt && await sendMail({ to: user.email, subject: `LinKod: ${row.title}`, text: `${row.mailText}\n\nOpen LinKod: ${appUrl()}${row.link ?? ''}\n\nYou can choose which emails you get under Settings, Notifications.` });
  await Notification.updateOne({ _id: id }, { $set: { mail: sent ? 'sent' : 'waiting' } });
  return sent;
}
/** Tries again for emails that failed a moment ago. Older ones are let go, because a late reminder is worse than none. */
export async function deliverWaiting(now: Date) {
  const rows = await Notification.find({ mail: 'waiting', mailTries: { $lt: 3 }, createdAt: { $gt: new Date(now.getTime() - 2 * 3600_000), $lt: new Date(now.getTime() - 60_000) } }).limit(200).select('_id').lean<{ _id: unknown }[]>();
  let sent = 0;
  for (const { _id } of rows) if (await deliver(_id)) sent++;
  return sent;
}
