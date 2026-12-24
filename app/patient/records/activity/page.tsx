import type { Metadata } from 'next';
import { Activity } from '@/components/screens/Activity';

export const metadata: Metadata = { title: 'Who opened my file' };

export default function Page() {
  return <Activity />;
}
