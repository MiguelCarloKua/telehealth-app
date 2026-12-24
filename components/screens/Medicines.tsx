'use client';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { Icon } from '@/components/icons';
import { RecordTabs, useWho } from '@/components/RecordTabs';
import { Field, Loading, Problem, Tick } from '@/components/ui';
import { api, useAction, useApi, useNow } from '@/lib/client';
import { PART_NAMES, PARTS } from '@/lib/settings';
import { dayText, longDayText, shortWeekday } from '@/lib/time';
import type { CurrentMedicine } from '@/lib/types';
import { dayKey } from '@/lib/time';

function Course({ course }: { course: NonNullable<CurrentMedicine['course']> }) {
  return <div className="my-3"><div role="img" aria-label={`Day ${course.day} of ${course.total}`} className="flex h-3.5 gap-[3px]">{course.total <= 31
    ? Array.from({ length: course.total }, (_, i) => <span key={i} className={`flex-1 rounded ${i + 1 === course.day ? 'bg-gold' : i + 1 < course.day ? 'bg-blue' : 'bg-line'}`} />)
    : <span className="flex-1 overflow-hidden rounded bg-line"><span className="block h-full border-r-8 border-gold bg-blue" style={{ width: `${(course.day / course.total) * 100}%` }} /></span>}</div><p className="mt-1.5">Day {course.day} of {course.total}</p></div>;
}
/** The last seven days. Full squares are days when every dose was marked. */
function Week({ item }: { item: CurrentMedicine }) {
  if (!item.parts.length) return null;
  return <ol aria-label="The last seven days" className="flex gap-2">{item.week.map(({ date, taken, due }) => { const done = taken >= due; return <li key={date} className="text-center"><span className="block text-[0.9375rem] text-mute">{shortWeekday(date)}</span><span role="img" aria-label={`${taken} of ${due} taken`} className={`mt-1 grid h-9 w-9 place-items-center rounded-[11px] border-3 text-sm font-bold ${done ? 'border-blue bg-blue text-white' : taken ? 'border-blue' : 'border-line text-mute'}`}>{done ? <Icon name="check" size={18} /> : taken ? `${taken}/${due}` : ''}</span></li>; })}</ol>;
}

/** Today's doses, each one a button. Used on the home page and here. */
export function Doses({ item, reload, light = false }: { item: CurrentMedicine; reload: () => Promise<unknown> | void; light?: boolean }) {
  const { busy, error, run } = useAction();
  const mark = (part: string, taken: boolean) => run(async () => { await api(`/medicines/${item.id}/doses`, 'POST', { part, taken }); await reload(); });
  return <div><div className="flex flex-wrap gap-2">
    {item.parts.map((part) => { const done = item.today.includes(part); return <button key={part} type="button" className="pick flex items-center gap-2 px-3.5" disabled={busy} style={busy ? { borderColor: 'var(--edge)' } : undefined} aria-pressed={done} aria-label={`${item.name}, ${PART_NAMES[part]}`} onClick={() => mark(part, !done)}>{done && <Icon name="check" size={18} />}{PART_NAMES[part]}</button>; })}
    {item.asNeeded && <><button type="button" className="pick px-3.5" disabled={busy} onClick={() => mark('extra', true)}>I took one</button>{item.extraToday > 0 && <span className="flex min-h-12 items-center gap-2 px-1"><b>{item.extraToday} today</b><button type="button" className="link" disabled={busy} onClick={() => mark('extra', false)}>Undo</button></span>}</>}
  </div><Problem light={light}>{error}</Problem></div>;
}
function Refill({ item, reload }: { item: CurrentMedicine; reload: () => Promise<void> }) {
  const [open, setOpen] = useState(false), [note, setNote] = useState('');
  const { busy, error, run } = useAction(), last = item.doctor.last, refill = item.refill;
  return <div>
    {refill?.status === 'waiting' && <p role="status"><b>Refill asked {dayText(refill.asked)}.</b> We’ll tell you when Dr. {last} answers.</p>}
    {refill?.status === 'declined' && <p><b>Dr. {last} didn’t refill this.</b> “{refill.answer}”</p>}
    {item.canRefill && !open && <button type="button" className="btn btn-sec mt-2" onClick={() => setOpen(true)}>Ask for a refill</button>}
    {open && <form className="soft mt-3 grid max-w-xl gap-4 p-5" onSubmit={(event) => { event.preventDefault(); run(async () => { await api(`/medicines/${item.id}/refill`, 'POST', { note }); setOpen(false); await reload(); }); }}><Field label={`Note to Dr. ${last}`}>{(id) => <textarea id={id} rows={2} maxLength={300} placeholder="Optional. How many are left, or how it’s going." className="field" value={note} onChange={(e) => setNote(e.target.value)} />}</Field><Problem>{error}</Problem><div className="flex flex-wrap gap-3"><button className="btn btn-pri" disabled={busy}>Send request</button><button type="button" className="btn btn-sec" onClick={() => setOpen(false)}>Go back</button></div></form>}
  </div>;
}
function Medicine({ item, reload }: { item: CurrentMedicine; reload: () => Promise<void> }) {
  const [edit, setEdit] = useState(false), { busy, error, run } = useAction();
  const change = (body: object) => run(async () => { await api(`/medicines/${item.id}`, 'PATCH', body); await reload(); });
  return (
    <li className="border-b border-line py-7"><div className="grid gap-x-14 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div><h3 className="head text-[1.5rem] font-semibold">{item.name}, {item.dosage}</h3><p>{item.frequency}, {item.duration}</p>{item.instructions && <p>{item.instructions}</p>}<p className="text-mute">From Dr. {item.doctor.first} {item.doctor.last}, {dayText(item.issued)}</p>{item.course && <Course course={item.course} />}<div className="mt-3"><Refill item={item} reload={reload} /></div></div>
      <div className="grid content-start gap-5"><div><p className="label">Today</p>{item.parts.length || item.asNeeded ? <Doses item={item} reload={reload} /> : <p className="text-mute">Choose when you take it, and you can mark it here.</p>}</div><Week item={item} />
        {!edit ? <button type="button" className="link justify-self-start" onClick={() => setEdit(true)}>Times and reminders</button> : <div className="soft grid gap-4 p-5">
          <div><p className="label">When do you take it?</p>{item.guessed && item.parts.length > 0 && <p className="mb-2 text-base text-mute">We guessed this from “{item.frequency}”. Check that it’s right.</p>}<div className="flex flex-wrap gap-2">{PARTS.map((part) => <button key={part} type="button" className="pick px-3.5" disabled={busy} aria-pressed={item.parts.includes(part)} onClick={() => change({ parts: item.parts.includes(part) ? item.parts.filter((value) => value !== part) : [...item.parts, part] })}>{PART_NAMES[part]}</button>)}</div></div>
          <Tick label="Remind me" checked={item.remind} disabled={busy} onChange={(remind) => change({ remind })} /><p className="text-base text-mute">Set the clock times under <Link href="/patient/settings/reminders" className="font-bold text-link underline">Reminders</Link>. If you’re not sure how to take this, ask your doctor.</p>
          <div className="flex flex-wrap gap-3"><button type="button" className="btn btn-pri" onClick={() => setEdit(false)}>Done</button><button type="button" className="btn btn-sec" disabled={busy} onClick={() => change({ stopped: true })}>I stopped taking this</button></div></div>}<Problem>{error}</Problem></div>
    </div></li>
  );
}
function Ended({ item, reload }: { item: CurrentMedicine; reload: () => Promise<void> }) {
  const { busy, error, run } = useAction();
  return <li className="flex flex-wrap items-center gap-x-8 gap-y-3"><div className="min-w-0 flex-[1_1_18rem]"><h3 className="text-lg font-bold">{item.name}, {item.dosage}</h3><p className="text-mute">{item.ended ? `Ended ${dayText(item.ended)}` : 'The course is finished'}. From Dr. {item.doctor.last}</p></div>
    {item.ended && !item.course?.over && item.canRefill && <button type="button" className="btn btn-sec" disabled={busy} onClick={() => run(async () => { await api(`/medicines/${item.id}`, 'PATCH', { stopped: false }); await reload(); })}>I take this again</button>}<Refill item={item} reload={reload} /><Problem>{error}</Problem></li>;
}
function List() {
  const now = useNow(), { query } = useWho(), { data, error, reload } = useApi<CurrentMedicine[]>(`/medicines${query}`);
  const running = data?.filter((item) => item.running) ?? [], ended = data?.filter((item) => !item.running) ?? [];
  return (
    <div className="wrap pb-16 pt-9"><RecordTabs title="medicines" on="/medicines" />
      {!data || !now ? <Loading error={error} retry={reload} /> : <>
        <section className="mt-9"><div className="flex flex-wrap items-baseline justify-between gap-x-6"><h2 className="sub">Taking now</h2><p className="text-mute">{longDayText(dayKey(now))}</p></div>{running.length ? <ul className="ruled">{running.map((item) => <Medicine key={item.id} item={item} reload={reload} />)}</ul> : <p className="ruled pt-4 text-mute">Nothing right now. Medicines your doctors prescribe show up here.</p>}</section>
        {ended.length > 0 && <section className="mt-12"><h2 className="sub">Ended</h2><ul className="rows ruled">{ended.map((item) => <Ended key={item.id} item={item} reload={reload} />)}</ul></section>}</>}
    </div>
  );
}
export const Medicines = () => <Suspense fallback={<Loading />}><List /></Suspense>;
