import type { Metadata } from 'next';
import { DoctorProfile } from '@/components/screens/DoctorProfile';

export const metadata: Metadata = { title: 'Doctor' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <DoctorProfile id={(await params).id} />;
}
