import type { Metadata } from 'next';
import { DoctorHome } from '@/components/screens/DoctorHome';
import { DoctorWaiting } from '@/components/screens/DoctorWaiting';
import { getSession } from '@/lib/server/session';

export const metadata: Metadata = { title: 'Today' };

export default async function Page() {
  return (await getSession())?.approved ? <DoctorHome /> : <DoctorWaiting />;
}
