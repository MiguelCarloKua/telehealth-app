'use client';
import Link from 'next/link';
import { useState } from 'react';
import { PasswordInput } from '@/components/PasswordInput';
import { PictureInput } from '@/components/PictureInput';
import { Avatar } from '@/components/people';
import { refreshMe } from '@/components/Shell';
import { Field, Problem } from '@/components/ui';
import { api, useAction } from '@/lib/client';
import { Part, SaveRow, type PageProps } from './parts';

function Email({ me }: PageProps) {
  const [open, setOpen] = useState(false), [email, setEmail] = useState(''), [password, setPassword] = useState(''), [sent, setSent] = useState('');
  const { busy, error, run } = useAction();
  const send = (body: object, to: string) => run(async () => { await api('/me/email', 'POST', body); setSent(to); setOpen(false); setPassword(''); setEmail(''); });
  return (
    <div className="grid gap-4"><p><b>{me.email}</b><span className="block text-mute">{me.emailConfirmed ? 'Confirmed' : 'Not confirmed yet. Until it is, we can’t email you reminders.'}</span></p>
      {!me.mailWorks ? <p className="text-mute">This server can’t send email yet, so an email can’t be confirmed or changed here.</p> : <>
        {sent && <p role="status" className="soft max-w-xl p-5"><b>We sent a link to {sent}.</b> Open it within 24 hours. {sent !== me.email && `Until then you log in with ${me.email}.`}</p>}
        {!open && <div className="flex flex-wrap gap-3">{!me.emailConfirmed && <button type="button" className="btn btn-pri" disabled={busy} onClick={() => send({}, me.email)}>{sent ? 'Send it again' : 'Send me a link to confirm it'}</button>}<button type="button" className="btn btn-sec" onClick={() => setOpen(true)}>Change email</button></div>}
        {open && <form className="grid max-w-xl gap-4" onSubmit={(event) => { event.preventDefault(); send({ email, password }, email.trim().toLowerCase()); }}>
          <Field label="New email" hint="We send a link there. Your email changes once you open it.">{(id) => <input id={id} type="email" autoComplete="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          <Field label="Your password">{(id) => <PasswordInput id={id} autoComplete="current-password" value={password} onChange={setPassword} />}</Field>
          <div className="flex flex-wrap gap-3"><button className="btn btn-pri" disabled={busy}>Send the link</button><button type="button" className="btn btn-sec" onClick={() => setOpen(false)}>Keep my email</button></div></form>}</>}
      <Problem>{error}</Problem></div>
  );
}
export function Account({ me, reload }: PageProps) {
  const [last, setLast] = useState(me.last), [phone, setPhone] = useState(me.phone), [image, setImage] = useState(me.image), [birthday, setBirthday] = useState(me.birthday ?? ''), [gender, setGender] = useState(me.gender), [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction(), patient = me.role === 'patient';
  const save = (event: React.FormEvent) => { event.preventDefault(); run(async () => {
    await api('/me', 'PATCH', { phone, ...(patient ? { last, ...(birthday ? { birthday } : {}), ...(gender ? { gender } : {}) } : {}), ...(image !== me.image ? { image } : {}) });
    refreshMe(); setSaved(true); reload();
  }); };
  return <>
    {me.role !== 'admin' && <Part title="About you"><form className="grid gap-5" onChange={() => setSaved(false)} onSubmit={save}>
      <PictureInput has={!!image} onChange={(next) => { setImage(next); setSaved(false); }} preview={<Avatar person={{ ...me, image }} size={84} doctor={!patient} />} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="First name">{(id) => <input id={id} className="field" disabled value={me.first} />}</Field>
        <Field label="Last name" hint={me.approval === 'approved' ? 'Checked with your license, so it can’t be changed' : undefined}>{(id) => <input id={id} className="field" required disabled={!patient} maxLength={80} value={last} onChange={(e) => setLast(e.target.value)} />}</Field>
        <Field label="Phone number">{(id) => <input id={id} type="tel" autoComplete="tel" className="field" required value={phone} onChange={(e) => setPhone(e.target.value)} />}</Field>
        {patient && <><Field label="Date of birth">{(id) => <input id={id} type="date" required className="field" value={birthday} onChange={(e) => setBirthday(e.target.value)} />}</Field>
          <Field label="Gender">{(id) => <select id={id} required className="field" value={gender} onChange={(e) => setGender(e.target.value)}><option value="" disabled>Choose</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select>}</Field></>}
      </div>
      {!patient && me.approval !== 'approved' && <p>To correct your name, specialty or license, go to <Link href="/doctor/dashboard" className="font-bold text-link underline">your home page</Link>.</p>}
      <SaveRow busy={busy} error={error} saved={saved} /></form></Part>}
    <Part title="Email" about="You log in with it, and it’s where a new password link goes."><Email me={me} reload={reload} /></Part>
  </>;
}
