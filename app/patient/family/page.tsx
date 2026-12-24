import type { Metadata } from 'next';
import { Family } from '@/components/screens/Family';

export const metadata: Metadata = { title: 'Family' };

export default function Page() {
  return <Family />;
}
