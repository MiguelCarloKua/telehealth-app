import { redirect } from 'next/navigation';
import { Shell } from '@/components/Shell';
import { getSession } from '@/lib/server/session';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect('/auth/login');
  if (session.role !== 'doctor') redirect(`/${session.role}/dashboard`);
  return <Shell role="doctor" look={session.look} approved={session.approved}>{children}</Shell>;
}
