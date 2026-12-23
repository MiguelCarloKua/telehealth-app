import type { Metadata } from 'next';
import { DoctorVisit } from '@/components/screens/DoctorVisit';

export const metadata: Metadata = { title: 'Visit' };

export default async function Page({ params }: { params: Promise<{ appointmentId: string }> }) {
  return <DoctorVisit id={(await params).appointmentId} />;
}
