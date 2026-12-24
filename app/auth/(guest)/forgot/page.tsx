import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Forgot } from '@/components/screens/Forgot';
import { mailReady } from '@/lib/server/mail';

export const metadata: Metadata = { title: 'Forgot your password?' };

export default async function Page() {
  await connection(); // read when asked, not when the site is built
  return <Forgot works={mailReady()} />;
}
