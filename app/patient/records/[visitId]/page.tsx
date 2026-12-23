import type { Metadata } from 'next';
import { VisitSummary } from '@/components/screens/VisitSummary';

export const metadata: Metadata = { title: 'Visit summary' };

export default async function Page({ params }: { params: Promise<{ visitId: string }> }) {
  return <VisitSummary id={(await params).visitId} />;
}
