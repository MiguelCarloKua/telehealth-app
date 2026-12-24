import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Print, type PrintKind } from '@/components/screens/Print';

export const metadata: Metadata = { title: 'Print' };

export default async function Page({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  if (!['visit', 'receipt', 'prescription'].includes(kind)) notFound();
  return <Print kind={kind as PrintKind} id={id} />;
}
