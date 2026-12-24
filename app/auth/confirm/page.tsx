import type { Metadata } from 'next';
import { Confirm } from '@/components/screens/Confirm';

export const metadata: Metadata = { title: 'Confirm your email', referrer: 'no-referrer' };

export default function Page() {
  return <Confirm />;
}
