import type { Metadata } from 'next';
import { Visits } from '@/components/screens/Visits';

export const metadata: Metadata = { title: 'Visits' };

export default function Page() {
  return <Visits />;
}
