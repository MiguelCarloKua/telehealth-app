import type { Metadata } from 'next';
import { DoctorHome } from '@/components/screens/DoctorHome';

export const metadata: Metadata = { title: 'Today' };

export default function Page() {
  return <DoctorHome />;
}
