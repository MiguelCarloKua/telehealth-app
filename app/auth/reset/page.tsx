import type { Metadata } from 'next';
import { Reset } from '@/components/screens/Reset';

export const metadata: Metadata = { title: 'Choose a new password', referrer: 'no-referrer' };

export default function Page() {
  return <Reset />;
}
