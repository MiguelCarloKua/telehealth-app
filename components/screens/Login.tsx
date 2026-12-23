'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Field, Problem } from '@/components/ui';
import { api, useAction } from '@/lib/client';
import { PasswordInput } from '@/components/PasswordInput';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction();
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    run(async () => { const { role } = await api<{ role: string }>('/auth/login', 'POST', { email, password }); window.location.assign(`/${role}/dashboard`); });
  };
  return (
    <form onSubmit={submit} className="grid gap-5">
      <h1 className="title">Log in</h1>
      <Field label="Email">{(id) => <input id={id} type="email" autoComplete="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
      <Field label="Password">{(id) => <PasswordInput id={id} autoComplete="current-password" value={password} onChange={setPassword} />}</Field>
      <Problem>{error}</Problem>
      <button className="btn btn-pri" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      <p>New here? <Link href="/auth/register" className="font-bold text-link underline">Create an account</Link></p>
    </form>
  );
}
