'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AreaSelect } from '@/components/AreaSelect';
import { Choices, commaList, Field, Tick } from '@/components/ui';
import { api, useAction } from '@/lib/client';
import { LANGUAGES } from '@/lib/languages';
import { MAX_FEE } from '@/lib/money';
import { longDayText } from '@/lib/time';
import type { VisitType } from '@/lib/types';
import { Part, SaveRow, type PageProps } from './parts';

const flip = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((value) => value !== item) : [...list, item]);
function useForm(reload: PageProps['reload']) {
  const [saved, setSaved] = useState(false), { busy, error, run } = useAction();
  const save = (body: () => object) => (event: React.FormEvent) => { event.preventDefault(); run(async () => { await api('/me', 'PATCH', body()); setSaved(true); await reload(); }); };
  return { save, edit: () => setSaved(false), row: { busy, error, saved } };
}
function Profile({ me, reload }: PageProps) {
  const [form, setForm] = useState({ years: String(me.years), bio: me.bio, treats: me.treats.join(', '), area: me.area ?? '' }), [languages, setLanguages] = useState(me.languages);
  const { save, edit, row } = useForm(reload);
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value });
  return (
    <form className="grid gap-5" onChange={edit} onSubmit={save(() => ({ ...form, area: form.area || undefined, treats: commaList(form.treats), languages }))}>
      <div className="grid gap-5 sm:grid-cols-2"><Field label="Specialty">{(id) => <input id={id} className="field" disabled value={me.specialty} />}</Field><Field label="License number" hint={me.expires ? `Valid until ${longDayText(me.expires)}` : undefined}>{(id) => <input id={id} className="field" disabled value={me.license} />}</Field>
        <Field label="Years of experience">{(id) => <input id={id} type="number" min={0} max={80} required className="field" value={form.years} onChange={set('years')} />}</Field>
        <Field label="Clinic area">{(id) => <AreaSelect id={id} value={form.area} onChange={(area) => { setForm({ ...form, area }); edit(); }} />}</Field></div>
      <Field label="What you treat" hint="Put a comma between them. MedAI and patients find you by these words.">{(id) => <input id={id} className="field" value={form.treats} onChange={set('treats')} />}</Field>
      <div><p className="label">Languages you speak</p><Choices label="Languages you speak" options={LANGUAGES.map((name) => [name, name] as const)} value={languages} onChange={(name) => { setLanguages(flip(languages, name)); edit(); }} /></div>
      <Field label="About you">{(id) => <textarea id={id} rows={3} maxLength={1000} className="field" value={form.bio} onChange={set('bio')} />}</Field>
      <SaveRow {...row} />
    </form>
  );
}
function Visits({ me, reload }: PageProps) {
  const [offers, setOffers] = useState<VisitType[]>(me.offers), [fee, setFee] = useState(me.fee === null ? '' : String(me.fee));
  const { save, edit, row } = useForm(reload);
  return (
    <form className="grid gap-6" onChange={edit} onSubmit={save(() => ({ offers, fee: fee === '' ? null : fee }))}>
      <div className="grid gap-3"><Tick label="Video calls" checked={offers.includes('video')} onChange={() => setOffers(flip(offers, 'video'))} /><Tick label="Chat" checked={offers.includes('live_chat')} onChange={() => setOffers(flip(offers, 'live_chat'))} /></div>
      <div className="max-w-xs"><Field label="Fee for each visit, in pesos" hint="Patients see it before they book. LinKod doesn’t collect payments.">{(id) => <input id={id} type="number" min={0} max={MAX_FEE} step={1} inputMode="numeric" placeholder="Not listed" className="field" value={fee} onChange={(e) => setFee(e.target.value)} />}</Field></div>
      <SaveRow {...row} />
    </form>
  );
}
function Breaks({ me, reload }: PageProps) {
  const [buffer, setBuffer] = useState(me.buffer), [on, setOn] = useState(!!me.pause), [pause, setPause] = useState(me.pause ?? { startTime: '12:00', endTime: '13:00' });
  const { save, edit, row } = useForm(reload);
  return (
    <form className="grid gap-6" onChange={edit} onSubmit={save(() => ({ buffer, pause: on ? pause : null }))}>
      <div><p className="label">Rest between visits</p><Choices label="Rest between visits" options={[[0, 'None'], [5, '5 min'], [10, '10 min'], [15, '15 min'], [30, '30 min']]} value={buffer} onChange={(next) => { setBuffer(next); edit(); }} /></div>
      <div className="grid gap-3"><Tick label="Take a break every day" checked={on} onChange={setOn} />{on && <div className="flex flex-wrap items-center gap-2">{(['startTime', 'endTime'] as const).map((key, i) => <span key={key} className="flex items-center gap-2">{i === 1 && 'to'}<input type="time" required aria-label={i ? 'Break ends' : 'Break starts'} className="field !w-[8.5rem] !px-2.5" value={pause[key]} onChange={(e) => setPause({ ...pause, [key]: e.target.value })} /></span>)}</div>}</div>
      <p className="text-mute">Visits already booked stay where they are.</p>
      <SaveRow {...row} />
    </form>
  );
}
export const Practice = (props: PageProps) => <>
  <Part title="Your profile" about="Patients see this when they look for a doctor."><Profile {...props} /></Part>
  <Part title="Visits you offer"><Visits {...props} /></Part>
  <Part title="Breaks" about="No times are offered during these."><Breaks {...props} /></Part>
  <Part title="Hours and time off"><Link href="/doctor/schedule" className="btn btn-sec">Change my schedule</Link></Part>
</>;
