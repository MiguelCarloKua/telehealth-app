import type { Metadata } from 'next';
import { Approvals } from '@/components/screens/Approvals';

export const metadata: Metadata = { title: 'Doctors' };

export default function Page() {
  return <Approvals />;
}
