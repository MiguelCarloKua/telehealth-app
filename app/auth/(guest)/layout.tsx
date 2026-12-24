import { redirect } from 'next/navigation';
import { getSession } from '@/lib/server/session';

/** Pages that only make sense before logging in. Links from an email also work while logged in, so they sit outside. */
export default async function Layout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (session) redirect(`/${session.role}/dashboard`);
  return children;
}
