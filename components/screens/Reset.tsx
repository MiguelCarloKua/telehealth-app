'use client';
import Link from 'next/link';
import { useState } from 'react';
import { PasswordInput } from '@/components/PasswordInput';
import { Field, Loading, Problem } from '@/components/ui';
import { api, useAction } from '@/lib/client';
import { useLinkSecret } from '@/lib/link-secret';
import { PASSWORD_RULE } from '@/lib/password';

export function Reset() {
  const token = useLinkSecret(), [password, setPassword] = useState(''), [done, setDone] = useState(false);
  const { busy, error, run } = useAction();
  if (token === null) return <Loading />;
  if (done) return <div className="grid gap-5"><h1 className="title">Password changed</h1><p role="status">Every device was logged out. Log in with your new password.</p><Link href="/auth/login" className="btn btn-pri justify-self-start">Log in</Link></div>;
  if (!token) return <div className="grid gap-5"><h1 className="title">This link is not complete</h1><p>Open it from the email again, or ask for a new one.</p><Link href="/auth/forgot" className="btn btn-pri justify-self-start">Ask for a new link</Link></div>;
  return (
    <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); run(async () => { await api('/auth/reset', 'POST', { token, password }); setDone(true); }); }}>
      <h1 className="title">Choose a new password</h1>
      <Field label="New password" hint={PASSWORD_RULE}>{(id) => <PasswordInput id={id} autoComplete="new-password" value={password} onChange={setPassword} />}</Field>
      <Problem>{error}</Problem><button className="btn btn-pri" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</button>
      {error && <p><Link href="/auth/forgot" className="font-bold text-link underline">Ask for a new link</Link></p>}
    </form>
  );
}
