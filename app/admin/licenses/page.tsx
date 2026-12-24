import type { Metadata } from 'next';
import { Licenses } from '@/components/screens/Licenses';

export const metadata: Metadata = { title: 'Licenses' };

export default function Page() {
  return <Licenses />;
}
