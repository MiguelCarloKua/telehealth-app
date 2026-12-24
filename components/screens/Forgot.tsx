'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Field, Problem } from '@/components/ui';
import { api, useAction } from '@/lib/client';

export function Forgot({ works }: { works: boolean }) {
  const [email, setEmail] = useState(''), [sent, setSent] = useState(false);
  const { busy, error, run } = useAction();
  const back = <p><Link href="/auth/login" className="font-bold text-link underline">Back to log in</Link></p>;
  if (!works) return <div className="grid gap-5"><h1 className="title">Forgot your password?</h1><p>This server can’t send email yet, so it can’t send you a link. Ask the people who run it to help you.</p>{back}</div>;
  if (sent) return <div className="grid gap-5"><h1 className="title">Check your email</h1><p role="status">If <b>{email}</b> has an account, a link is on its way. It works once, for 60 minutes. If nothing comes, look in your spam folder.</p><button type="button" className="btn btn-sec justify-self-start" onClick={() => setSent(false)}>Use another email</button>{back}</div>;
  return (
    <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); run(async () => { await api('/auth/forgot', 'POST', { email }); setSent(true); }); }}>
      <h1 className="title">Forgot your password?</h1><p>Type your email. We send you a link to choose a new one.</p>
      <Field label="Email">{(id) => <input id={id} type="email" autoComplete="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
      <Problem>{error}</Problem><button className="btn btn-pri" disabled={busy}>{busy ? 'Sending…' : 'Send me a link'}</button>{back}
    </form>
  );
}
