import type { Metadata } from 'next';
import { Basics } from '@/components/screens/Basics';

export const metadata: Metadata = { title: 'Health basics' };

export default function Page() {
  return <Basics />;
}
