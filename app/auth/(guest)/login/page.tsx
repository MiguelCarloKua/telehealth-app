import type { Metadata } from 'next';
import { Login } from '@/components/screens/Login';

export const metadata: Metadata = { title: 'Log in' };

export default function Page() {
  return <Login />;
}
