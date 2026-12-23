import type { Metadata } from 'next';
import { MedAI } from '@/components/screens/MedAI';

export const metadata: Metadata = { title: 'MedAI' };

export default function Page() {
  return <MedAI />;
}
