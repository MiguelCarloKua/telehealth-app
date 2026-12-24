import type { Metadata } from 'next';
import { Medicines } from '@/components/screens/Medicines';

export const metadata: Metadata = { title: 'Medicines' };

export default function Page() {
  return <Medicines />;
}
