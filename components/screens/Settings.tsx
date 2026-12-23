'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AreaSelect } from '@/components/AreaSelect';
import { BasicsForm } from '@/components/BasicsForm';
import { PasswordInput } from '@/components/PasswordInput';
import { PictureInput } from '@/components/PictureInput';
import { Avatar } from '@/components/people';
import { refreshMe } from '@/components/Shell';
import { ThemeChoice } from '@/components/theme';
import { commaList, Field, Loading, Problem } from '@/components/ui';
import { api, useAction, useApi } from '@/lib/client';
import { PASSWORD_RULE } from '@/lib/password';
import type { Me } from '@/lib/types';

const Part = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="grid gap-x-12 gap-y-4 border-t-3 border-ink py-8 md:grid-cols-[220px_minmax(0,1fr)]"><h2 className="sub">{title}</h2><div className="min-w-0 max-w-2xl">{children}</div></section>;
const Saved = ({ on }: { on: boolean }) => <span role="status" className="font-bold">{on && 'Saved'}</span>;

function Account({ me }: { me: Me }) {
  const [last, setLast] = useState(me.last), [phone, setPhone] = useState(me.phone), [image, setImage] = useState(me.image), [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction(), checked = me.approval === 'approved';
  return (
    <form className="grid gap-5" onChange={() => setSaved(false)} onSubmit={(event) => { event.preventDefault(); run(async () => { await api('/me', 'PATCH', { ...(me.role === 'patient' ? { last } : {}), phone, ...(image !== me.image ? { image } : {}) }); refreshMe(); setSaved(true); }); }}>
      <PictureInput has={!!image} onChange={setImage} preview={<Avatar person={{ ...me, image }} size={84} doctor={me.role === 'doctor'} />} />
      <div className="grid gap-5 sm:grid-cols-2"><Field label="First name">{(id) => <input id={id} className="field" disabled value={me.first} />}</Field><Field label="Last name" hint={checked ? 'Checked with your license, so it can’t be changed' : undefined}>{(id) => <input id={id} className="field" required disabled={me.role === 'doctor'} maxLength={80} value={last} onChange={(e) => setLast(e.target.value)} />}</Field><Field label="Email">{(id) => <input id={id} className="field" disabled value={me.email} />}</Field><Field label="Phone number">{(id) => <input id={id} type="tel" className="field" required value={phone} onChange={(e) => setPhone(e.target.value)} />}</Field></div>
      <Problem>{error}</Problem><div className="flex items-center gap-4"><button className="btn btn-pri" disabled={busy}>Save</button><Saved on={saved} /></div>
    </form>
  );
}
function Practice({ me }: { me: Me }) {
  const [form, setForm] = useState({ years: String(me.years), bio: me.bio, treats: me.treats.join(', '), area: me.area ?? '' }), [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value });
  return (
    <form className="grid gap-5" onChange={() => setSaved(false)} onSubmit={(event) => { event.preventDefault(); run(async () => { await api('/me', 'PATCH', { ...form, area: form.area || undefined, treats: commaList(form.treats) }); setSaved(true); }); }}>
      <div className="grid gap-5 sm:grid-cols-2"><Field label="Specialty">{(id) => <input id={id} className="field" disabled value={me.specialty} />}</Field><Field label="Years of experience">{(id) => <input id={id} type="number" min={0} max={80} required className="field" value={form.years} onChange={set('years')} />}</Field>
        <Field label="Clinic area">{(id) => <AreaSelect id={id} value={form.area} onChange={(area) => { setForm({ ...form, area }); setSaved(false); }} />}</Field><Field label="License number">{(id) => <input id={id} className="field" disabled value={me.license} />}</Field></div>
      <Field label="What you treat" hint="Put a comma between them. MedAI and patients find you by these words.">{(id) => <input id={id} className="field" value={form.treats} onChange={set('treats')} />}</Field>
      <Field label="About you">{(id) => <textarea id={id} rows={3} maxLength={1000} className="field" value={form.bio} onChange={set('bio')} />}</Field>
      <Problem>{error}</Problem><div className="flex items-center gap-4"><button className="btn btn-pri" disabled={busy}>Save</button><Saved on={saved} /></div>
    </form>
  );
}
function Password() {
  const [password, setPassword] = useState(''), [newPassword, setNew] = useState(''), [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();
  return (
    <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); setSaved(false); run(async () => { await api('/me', 'PATCH', { password, newPassword }); setPassword(''); setNew(''); setSaved(true); }); }}>
      <div className="grid gap-5 sm:grid-cols-2"><Field label="Current password">{(id) => <PasswordInput id={id} autoComplete="current-password" value={password} onChange={setPassword} />}</Field><Field label="New password" hint={PASSWORD_RULE}>{(id) => <PasswordInput id={id} autoComplete="new-password" value={newPassword} onChange={setNew} />}</Field></div>
      <Problem>{error}</Problem><div className="flex items-center gap-4"><button className="btn btn-pri" disabled={busy}>Change password</button><Saved on={saved} /></div>
    </form>
  );
}
function Close({ doctor }: { doctor: boolean }) {
  const [open, setOpen] = useState(false), [password, setPassword] = useState('');
  const { busy, error, run } = useAction();
  return <>
    <p>{doctor ? 'Your upcoming visits are cancelled and your profile is removed. Patients keep the notes you wrote, with your name on them.' : 'Your visits, records, prescriptions and chats are deleted for good.'}</p>
    {!open ? <button type="button" className="btn btn-sec mt-4" onClick={() => setOpen(true)}>Delete my account</button> : <form className="mt-4 grid max-w-sm gap-4" onSubmit={(event) => { event.preventDefault(); run(async () => { await api('/me', 'DELETE', { password }); window.location.assign('/'); }); }}><Field label="Your password, to confirm">{(id) => <PasswordInput id={id} autoComplete="current-password" value={password} onChange={setPassword} />}</Field><Problem>{error}</Problem><div className="flex flex-wrap gap-3"><button type="button" className="btn btn-pri" onClick={() => setOpen(false)}>Keep my account</button><button className="btn btn-bad" disabled={busy}>Delete for good</button></div></form>}
  </>;
}
export function Settings() {
  const { data: me, error, reload } = useApi<Me>('/me');
  const [basics, setBasics] = useState(false);
  if (!me) return <Loading error={error} retry={reload} />;
  const doctor = me.role === 'doctor';
  if (me.role === 'admin') return <div className="wrap pb-16 pt-9"><h1 className="title mb-8">Settings</h1><Part title="Password"><Password /></Part><Part title="Colors"><ThemeChoice /></Part></div>;
  return (
    <div className="wrap pb-16 pt-9"><h1 className="title mb-8">Settings</h1>
      <Part title="Your details"><Account me={me} /></Part>
      {doctor ? <Part title="Your practice">{me.approval !== 'approved' && <p className="mb-5">To correct your name, specialty or license, go to <Link href="/doctor/dashboard" className="font-bold text-link underline">your home page</Link>.</p>}<Practice me={me} /></Part> : <Part title="Health basics"><div onChange={() => setBasics(false)}><BasicsForm me={me} label="Save" saved={() => setBasics(true)} /></div><Saved on={basics} /></Part>}
      <Part title="Password"><Password /></Part><Part title="Colors"><ThemeChoice /></Part><Part title="Delete account"><Close doctor={doctor} /></Part></div>
  );
}
