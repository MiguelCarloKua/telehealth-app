'use client';
import Link from 'next/link';
import { useState } from 'react';
import { PasswordInput } from '@/components/PasswordInput';
import { PictureInput } from '@/components/PictureInput';
import { Avatar } from '@/components/people';
import { Field, Problem } from '@/components/ui';
import { api, useAction } from '@/lib/client';
import { PASSWORD_RULE } from '@/lib/password';
import { SPECIALTIES } from '@/lib/specialties';

const EMPTY = { first: '', last: '', email: '', phone: '', password: '', birthday: '', gender: '', specialty: '', license: '', expires: '' };
export function Register() {
  const [role, setRole] = useState<'patient' | 'doctor'>('patient');
  const [form, setForm] = useState(EMPTY);
  const [image, setImage] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  const input = (key: keyof typeof EMPTY, label: string, props: React.ComponentProps<'input'> = {}, hint?: string) =>
    <Field label={label} hint={hint}>{(id) => <input id={id} required className="field" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />}</Field>;
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    run(async () => { await api('/auth/register', 'POST', { ...form, expires: form.expires || undefined, role, image }); window.location.assign(role === 'doctor' ? '/doctor/dashboard' : '/patient/onboarding'); });
  };
  return (
    <form onSubmit={submit} className="grid gap-5">
      <h1 className="title">Create your account</h1>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="I am a">{(['patient', 'doctor'] as const).map((value) => <button key={value} type="button" className="pick" aria-pressed={role === value} onClick={() => setRole(value)}>I’m a {value}</button>)}</div>
      <PictureInput has={!!image} onChange={setImage} preview={<Avatar person={{ first: form.first || ' ', last: form.last || ' ', image, face: null }} size={64} doctor={role === 'doctor'} />} />
      <div className="grid gap-5 sm:grid-cols-2">
        {input('first', 'First name', { autoComplete: 'given-name' })}{input('last', 'Last name', { autoComplete: 'family-name' })}
        {input('email', 'Email', { type: 'email', autoComplete: 'email' })}{input('phone', 'Phone number', { type: 'tel', autoComplete: 'tel', placeholder: '+639123456789' })}
        {role === 'patient' ? <>
          {input('birthday', 'Date of birth', { type: 'date', autoComplete: 'bday' })}
          <Field label="Gender">{(id) => <select id={id} required className="field" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}><option value="">Choose</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select>}</Field>
        </> : <>
          <Field label="Specialty">{(id) => <select id={id} required className="field" value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })}><option value="">Choose</option>{SPECIALTIES.map((name) => <option key={name}>{name}</option>)}</select>}</Field>
          {input('license', 'License number', {}, 'We check it before patients can book you.')}{input('expires', 'License valid until', { type: 'date', required: false }, 'Optional. It’s on your PRC card.')}
        </>}
      </div>
      <Field label="Password" hint={PASSWORD_RULE}>{(id) => <PasswordInput id={id} autoComplete="new-password" value={form.password} onChange={(password) => setForm({ ...form, password })} />}</Field>
      <Problem>{error}</Problem>
      <button className="btn btn-pri" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
      <p>Already have one? <Link href="/auth/login" className="font-bold text-link underline">Log in</Link></p>
    </form>
  );
}
