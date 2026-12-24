'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Choices, Field } from '@/components/ui';
import { api, useAction } from '@/lib/client';
import { EARLY, LATE, leadText, PART_NAMES, PARTS } from '@/lib/settings';
import { Part, SaveRow, useInstant, type PageProps } from './parts';

function Before({ me }: PageProps) {
  const { now, change, note } = useInstant(me.settings.remind, (remind) => ({ remind }));
  const row = (label: string, all: number[]) => {
    const other = now.filter((lead) => !all.includes(lead)), mine = now.find((lead) => all.includes(lead)) ?? 0;
    return <div><p className="label">{label}</p><Choices label={label} options={[...all.map((lead) => [lead, leadText(lead)] as const), [0, 'Off'] as const]} value={mine} onChange={(lead) => change(lead ? [...other, lead] : other)} /></div>;
  };
  return <div className="grid gap-6">{row('Early', EARLY)}{row('Just before', LATE)}<div className="-mt-6">{note}</div></div>;
}
function Medicines({ me }: PageProps) {
  const [times, setTimes] = useState(me.settings.doseTimes), [saved, setSaved] = useState(false), { busy, error, run } = useAction();
  return (
    <form className="grid gap-5" onChange={() => setSaved(false)} onSubmit={(event) => { event.preventDefault(); run(async () => { await api('/me/settings', 'PATCH', { doseTimes: times }); setSaved(true); }); }}>
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">{PARTS.map((part) => <Field key={part} label={PART_NAMES[part]}>{(id) => <input id={id} type="time" required className="field !px-2.5" value={times[part]} onChange={(e) => setTimes({ ...times, [part]: e.target.value })} />}</Field>)}</div>
      <SaveRow busy={busy} error={error} saved={saved} label="Save times" />
    </form>
  );
}
export const Reminders = (props: PageProps) => <>
  <Part title="Before a visit" about="Choose when we remind you."><Before {...props} /></Part>
  {props.me.role === 'patient' && <Part title="Medicines" about="We remind you at these times, only for medicines you take then."><Medicines {...props} /><p className="mt-4">Choose when you take each one in <Link href="/patient/records/medicines" className="font-bold text-link underline">your medicines</Link>.</p></Part>}
  <Part title="Where they go"><Link href={`/${props.me.role}/settings/notifications`} className="btn btn-sec">Choose app or email</Link></Part>
</>;
