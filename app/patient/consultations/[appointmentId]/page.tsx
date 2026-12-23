import type { Metadata } from 'next';
import { PatientVisit } from '@/components/screens/PatientVisit';

export const metadata: Metadata = { title: 'Your visit' };

export default async function Page({ params }: { params: Promise<{ appointmentId: string }> }) {
  return <PatientVisit id={(await params).appointmentId} />;
}
