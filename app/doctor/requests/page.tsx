import type { Metadata } from 'next';
import { Requests } from '@/components/screens/Requests';

export const metadata: Metadata = { title: 'Requests' };

export default function Page() {
  return <Requests />;
}
