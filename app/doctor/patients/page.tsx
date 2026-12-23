import type { Metadata } from 'next';
import { Patients } from '@/components/screens/Patients';

export const metadata: Metadata = { title: 'Patients' };

export default function Page() {
  return <Patients />;
}
