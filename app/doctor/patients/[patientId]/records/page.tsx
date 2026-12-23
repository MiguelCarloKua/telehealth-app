import type { Metadata } from 'next';
import { PatientFileScreen } from '@/components/screens/PatientFileScreen';

export const metadata: Metadata = { title: 'Patient file' };

export default async function Page({ params }: { params: Promise<{ patientId: string }> }) {
  return <PatientFileScreen id={(await params).patientId} />;
}
