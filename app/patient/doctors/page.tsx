import type { Metadata } from 'next';
import { FindDoctor } from '@/components/screens/FindDoctor';

export const metadata: Metadata = { title: 'Find a doctor' };

export default function Page() {
  return <FindDoctor />;
}
