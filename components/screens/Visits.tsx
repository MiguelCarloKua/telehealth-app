'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/icons';
import { Avatar } from '@/components/people';
import { Loading, Problem } from '@/components/ui';
import { canUndo, kindText, VisitPanel, whenText } from '@/components/VisitPanel';
import { api, useAction, useApi, useNow } from '@/lib/client';
import { againLink } from '@/lib/links';
import { dayText, timeText } from '@/lib/time';
import type { Visit, WaitingDay } from '@/lib/types';
import { minutesUntil, visitState } from '@/lib/visits';

const WORDS = { finished: 'Visit finished', missed: 'This visit didn’t happen', cancelled: 'Cancelled' };
function Row({ visit, now, first, last, reload }: { visit: Visit; now: Date; first: boolean; last: boolean; reload: () => void }) {
  const [open, setOpen] = useState(false);
  const { busy, error, run } = useAction();
  const state = visitState(visit, now), ahead = state === 'upcoming' || state === 'waiting' || state === 'live';
  if (open && (ahead || state === 'cancelled')) return <li className="my-2.5"><VisitPanel visit={visit} now={now} changed={reload} /></li>;
  const live = state === 'live', mins = minutesUntil(visit, now);
  const title = live ? `Dr. ${visit.doctor.last} is ready` : state === 'waiting' ? (mins > 0 ? `Starts in ${mins} min` : `Waiting for Dr. ${visit.doctor.last}`) : state === 'upcoming' ? whenText(visit, now) : WORDS[state as keyof typeof WORDS];
  return (
    <li className="flex gap-[clamp(12px,2.5vw,32px)]">
      <div className="relative w-[34px] shrink-0"><span className="absolute left-[13px] w-2 bg-blue" style={{ top: first ? '50%' : 0, bottom: last ? '50%' : 0 }} /><span className={`absolute left-0 top-[calc(50%-17px)] h-[34px] w-[34px] rounded-[11px] border-7 border-blue ${live ? 'bg-gold' : state === 'finished' ? 'bg-blue' : 'bg-card'}`} /></div>
      <div className={`my-[9px] flex min-w-0 flex-1 flex-wrap items-center gap-x-8 gap-y-3.5 rounded-3xl border-2 p-[clamp(18px,2.2vw,28px)] ${live ? 'on panel border-panel' : 'border-line bg-card'}`}>
        <Avatar person={visit.doctor} size={60} doctor />
        <div className="min-w-0 flex-[1_1_280px]"><h2 className={live ? 'text-[clamp(1.75rem,3.4vw,2.625rem)]' : 'text-[1.625rem]'}>{title}</h2><p className={live ? 'text-soft' : 'text-mute'}>{visit.own ? '' : `${visit.patient.first}: `}{kindText(visit)} with Dr. {visit.doctor.first} {visit.doctor.last}{state === 'upcoming' ? '' : `, ${dayText(visit.date, now)} at ${timeText(visit.startTime)}`}. {visit.reason}</p><Problem light={live}>{error}</Problem></div>
        <div className="flex flex-wrap gap-2.5">
          {live && <Link href={`/patient/consultations/${visit.id}`} className="btn btn-go"><Icon name={visit.type === 'video' ? 'video' : 'chat'} />Join now</Link>}
          {state === 'waiting' && <Link href={`/patient/consultations/${visit.id}`} className="btn btn-pri">Enter waiting room</Link>}
          {(state === 'upcoming' || state === 'waiting') && <button type="button" className="btn btn-sec" onClick={() => setOpen(true)}>Change</button>}
          {state === 'finished' && <Link href={`/patient/records/${visit.id}`} className="btn btn-pri">Open summary</Link>}
          {state === 'finished' && <Link href={againLink(visit)} className="btn btn-sec">Book again</Link>}
          {state === 'missed' && <Link href={againLink(visit)} className="btn btn-pri">Book a new time</Link>}
          {state === 'cancelled' && canUndo(visit, now) && <button type="button" className="btn btn-sec" disabled={busy} onClick={() => run(async () => { await api(`/appointments/${visit.id}`, 'PATCH', { action: 'restore' }); reload(); })}>Undo</button>}
        </div>
      </div>
    </li>
  );
}
function WaitingDays() {
  const { data, reload } = useApi<WaitingDay[]>('/waitlist', 30_000), { busy, error, run } = useAction();
  if (!data?.length) return null;
  return <section className="mt-10"><h2 className="sub">Waiting for a time</h2><ul className="rows ruled">{data.map((day) => (
    <li key={day.id} className="flex flex-wrap items-center gap-x-5 gap-y-3"><Avatar person={day.doctor} size={52} doctor /><div className="min-w-0 flex-[1_1_15rem]"><p className="text-lg font-bold">{dayText(day.date)}</p><p className="text-mute">Dr. {day.doctor.first} {day.doctor.last}. {day.open ? 'A time is open now. The first person to book gets it.' : 'Full. We tell you when someone cancels.'}</p></div>
      <div className="flex flex-wrap gap-2.5">{day.open && <Link href={`/patient/doctors?${new URLSearchParams({ doctor: day.doctor.id, day: day.date, for: day.patient.id })}`} className="btn btn-pri">Book it</Link>}<button type="button" className="btn btn-sec" disabled={busy} onClick={() => run(async () => { await api(`/waitlist/${day.id}`, 'DELETE'); await reload(); })}>Stop waiting</button></div></li>))}</ul><Problem>{error}</Problem></section>;
}
export function Visits() {
  const now = useNow();
  const { data, error, reload } = useApi<Visit[]>('/appointments', 10_000);
  if (!data || !now) return <Loading error={error} retry={reload} />;
  const ahead = data.filter((visit) => ['upcoming', 'waiting', 'live'].includes(visitState(visit, now)));
  const past = data.filter((visit) => !ahead.includes(visit)).reverse();
  const list = (visits: Visit[]) => <ol className="mt-3">{visits.map((visit, i) => <Row key={visit.id} visit={visit} now={now} first={i === 0} last={i === visits.length - 1} reload={reload} />)}</ol>;
  return (
    <div className="wrap pb-16 pt-9">
      <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="title">Your visits</h1><Link href="/patient/doctors" className="btn btn-pri"><Icon name="plus" />Book a visit</Link></div>
      <section className="mt-8"><h2 className="sub">Coming up</h2>{ahead.length ? list(ahead) : <p className="mt-3 text-mute">Nothing planned.</p>}</section>
      <WaitingDays />
      <section className="mt-10"><h2 className="sub">Past</h2>{past.length ? list(past) : <p className="mt-3 text-mute">Your past visits show up here.</p>}</section>
    </div>
  );
}
