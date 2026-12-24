import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Settings } from '@/components/screens/Settings';
import { sectionOf } from '@/lib/setting-pages';

export const metadata: Metadata = { title: 'Settings' };

export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const section = sectionOf('patient', (await params).section);
  if (!section) notFound();
  return <Settings role="patient" section={section} />;
}
