'use client';
import Link from 'next/link';
import { BasicsForm } from '@/components/BasicsForm';
import { Loading } from '@/components/ui';
import { useApi } from '@/lib/client';
import type { Me } from '@/lib/types';

export function Basics() {
  const { data, error, reload } = useApi<Me>('/me');
  if (!data) return <Loading error={error} retry={reload} />;
  return <div className="wrap max-w-3xl pb-16 pt-9"><h1 className="title">Your health basics</h1><p className="mb-7 mt-3 text-mute">Your doctors see these before you talk. You can change them any time in Settings.</p><BasicsForm me={data} label="Save and continue" saved={() => window.location.assign('/patient/dashboard')} /><Link href="/patient/dashboard" className="mt-4 inline-flex min-h-11 items-center font-bold text-link underline">Do this later</Link></div>;
}
