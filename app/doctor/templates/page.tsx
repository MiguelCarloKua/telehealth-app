import type { Metadata } from 'next';
import { Templates } from '@/components/screens/Templates';

export const metadata: Metadata = { title: 'Note templates' };

export default function Page() {
  return <Templates />;
}
