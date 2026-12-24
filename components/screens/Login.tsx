'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Field, Problem } from '@/components/ui';
import { api, useAction } from '@/lib/client';
import { PasswordInput } from '@/components/PasswordInput';

type Answer = { role: string } | { step: 'code' };
export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [step, setStep] = useState<'password' | 'code'>('password'), [code, setCode] = useState(''), [lost, setLost] = useState(false);
  const { busy, error, setError, run } = useAction();
  const enter = (answer: Answer) => { if ('role' in answer) window.location.assign(`/${answer.role}/dashboard`); else { setStep('code'); setPassword(''); } };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    run(async () => enter(await (step === 'code' ? api<Answer>('/auth/login/code', 'POST', { code }) : api<Answer>('/auth/login', 'POST', { email, password }))));
  };
  if (step === 'code') return (
    <form onSubmit={submit} className="grid gap-5">
      <h1 className="title">Type your code</h1><p>{lost ? 'Use one of the recovery codes you saved. Each one works once.' : 'Open your authenticator app and type the code for LinKod.'}</p>
      <Field label={lost ? 'Recovery code' : 'Code'}>{(id) => <input key={String(lost)} id={id} required autoFocus autoComplete="one-time-code" inputMode={lost ? 'text' : 'numeric'} maxLength={16} className="field font-mono text-xl" value={code} onChange={(e) => setCode(e.target.value)} />}</Field>
      <Problem>{error}</Problem>
      <button className="btn btn-pri" disabled={busy}>{busy ? 'Checking…' : 'Log in'}</button>
      <div className="flex flex-wrap gap-x-6"><button type="button" className="link" onClick={() => { setLost(!lost); setCode(''); setError(''); }}>{lost ? 'Use my app instead' : 'I don’t have my phone'}</button><button type="button" className="link" onClick={() => { setStep('password'); setCode(''); setLost(false); setError(''); }}>Start over</button></div>
    </form>
  );
  return (
    <form onSubmit={submit} className="grid gap-5">
      <h1 className="title">Log in</h1>
      <Field label="Email">{(id) => <input id={id} type="email" autoComplete="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
      <Field label="Password">{(id) => <PasswordInput id={id} autoComplete="current-password" value={password} onChange={setPassword} />}</Field>
      <Problem>{error}</Problem>
      <button className="btn btn-pri" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      <div><p><Link href="/auth/forgot" className="font-bold text-link underline">Forgot your password?</Link></p><p className="mt-3">New here? <Link href="/auth/register" className="font-bold text-link underline">Create an account</Link></p></div>
    </form>
  );
}
