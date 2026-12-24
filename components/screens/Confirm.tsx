'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Loading, Problem } from '@/components/ui';
import { api, useAction } from '@/lib/client';
import { useLinkSecret } from '@/lib/link-secret';

/** Asks for a tap, because some email programs open every link by themselves to check it. */
export function Confirm() {
  const token = useLinkSecret(), [done, setDone] = useState(false);
  const { busy, error, run } = useAction();
  if (token === null) return <Loading />;
  if (done) return <div className="grid gap-5"><h1 className="title">Email confirmed</h1><p role="status">You log in with this email from now on, and we can send your reminders there.</p><Link href="/auth/login" className="btn btn-pri justify-self-start">Go to LinKod</Link></div>;
  if (!token) return <div className="grid gap-5"><h1 className="title">This link is not complete</h1><p>Open it from the email again. To get a new one, log in and go to Settings.</p><Link href="/auth/login" className="btn btn-pri justify-self-start">Go to LinKod</Link></div>;
  return <div className="grid gap-5"><h1 className="title">Confirm your email</h1><p>Tap the button if you asked for this.</p><Problem>{error}</Problem><button type="button" className="btn btn-pri justify-self-start" disabled={busy} onClick={() => run(async () => { await api('/auth/confirm', 'POST', { token }); setDone(true); })}>Yes, this is my email</button></div>;
}
