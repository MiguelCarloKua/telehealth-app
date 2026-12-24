import { HttpError, readBody, route } from '@/lib/server/http';
import { limit } from '@/lib/server/limit';
import { downloadData } from '@/lib/server/account';
import { notify } from '@/lib/server/notify';
import { checkPassword } from '@/lib/server/password';
import { requireAccount } from '@/lib/server/session';

export const POST = route(async (request) => {
  const session = await requireAccount();
  if (session.role === 'admin') throw new HttpError(403, 'Admin accounts hold nothing to download.');
  await checkPassword(session.id, (await readBody(request)).password);
  await limit(`download|${session.id}`, 5, 60, 'You downloaded your data several times this hour. Try again later.');
  await notify(session.id, 'security', { title: 'Your data was downloaded', message: 'If this wasn’t you, change your password.', link: '/settings/security' });
  return downloadData(session);
});
