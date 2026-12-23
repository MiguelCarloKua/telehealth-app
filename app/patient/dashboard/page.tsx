import type { Metadata } from 'next';
import { PatientHome } from '@/components/screens/PatientHome';

export const metadata: Metadata = { title: 'Home' };

export default function Page() {
  return <PatientHome />;
}
