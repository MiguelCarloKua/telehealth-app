'use client';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { Avatar } from '@/components/people';
import { PatientFacts } from '@/components/PatientFacts';
import { Loading, Problem } from '@/components/ui';
import { kindText, whenText } from '@/components/VisitPanel';
import { api, useAction, useApi, useNow } from '@/lib/client';
import { at, dayKey, dayText, greeting, longDayText, timeText } from '@/lib/time';
import type { Me, PatientGlance, RefillItem, Visit } from '@/lib/types';
import { visitState } from '@/lib/visits';

export function DoctorHome() {
  const now = useNow();
  const me = useApi<Me>('/me'), visits = useApi<Visit[]>('/appointments', 10_000);
  const { busy, error: failed, run } = useAction();
  const open = visits.data && now ? visits.data.filter((visit) => ['live', 'waiting', 'upcoming'].includes(visitState(visit, now))).sort((a, b) => Number(visitState(b, now) === 'live') - Number(visitState(a, now) === 'live') || at(a.date, a.startTime).getTime() - at(b.date, b.startTime).getTime()) : [];
  const next = open[0];
  const file = useApi<PatientGlance>(next ? `/patients/${next.patient.id}?glance=yes` : null), refills = useApi<RefillItem[]>('/refills', 30_000);
  if (!now || !me.data || !visits.data) return <Loading error={me.error || visits.error} retry={() => { me.reload(); visits.reload(); }} />;
  const today = dayKey(now), day = visits.data.filter((visit) => visit.date === today && visit.status !== 'cancelled'), done = day.filter((visit) => visitState(visit, now) === 'finished').length;
  const unsent = visits.data.filter((visit) => visitState(visit, now) === 'finished' && !visit.hasSummary).reverse(), state = next && visitState(next, now);
  const asked = refills.data?.filter(({ status }) => status === 'waiting') ?? [];
  return (
    <div className="wrap grid gap-10 pb-16 pt-9 [&>*]:min-w-0"><div className="flex flex-wrap items-baseline justify-between gap-x-6"><p className="head sub">{greeting(now)}, Dr. {me.data.last}</p><p className="text-mute">{longDayText(today)}</p></div>
      {!me.data.hours.length && <p className="soft flex flex-wrap items-center justify-between gap-4 p-6"><span><b>Patients can’t book you yet.</b> Set the hours you’re open first.</span><Link href="/doctor/schedule" className="btn btn-pri">Set my hours</Link></p>}
      {next ? <section aria-label="Next patient" className="on panel flex flex-wrap items-center gap-x-14 gap-y-8 p-[clamp(26px,4.5vw,56px)]"><Avatar person={next.patient} size={148} />
        <div className="min-w-0 flex-[999_1_min(100%,400px)]"><p role="status" className="mb-2 font-semibold text-gold">{state === 'live' ? 'You’re in a visit' : `Next patient, ${whenText(next, now)}`}</p><h1 className="text-[clamp(2.375rem,5vw,4rem)] leading-none">{next.patient.first} {next.patient.last}</h1><p className="mb-6 mt-3.5 text-xl text-soft">{next.reason}. {kindText(next)}.{next.note && <> They added: “{next.note}”</>}</p>
          {state === 'live' ? <Link href={`/doctor/consultations/${next.id}`} className="btn btn-go">Go back to the visit</Link> : state === 'waiting' ? <button type="button" className="btn btn-go" disabled={busy} onClick={() => run(async () => { await api(`/appointments/${next.id}`, 'PATCH', { action: 'start' }); window.location.assign(`/doctor/consultations/${next.id}`); })}><Icon name={next.type === 'video' ? 'video' : 'chat'} />Start visit</button> : <Link href={`/doctor/patients/${next.patient.id}/records`} className="btn btn-go">Read their file</Link>}<div className="mt-3"><Problem light>{failed}</Problem></div></div>
        {file.data && <dl className="grid flex-[1_1_280px] grid-cols-2 gap-x-6 gap-y-5"><PatientFacts file={file.data} light /></dl>}</section>
        : <section className="on panel p-[clamp(26px,4.5vw,56px)]"><h1 className="text-[clamp(2.375rem,5vw,4rem)] leading-none">No visits coming up</h1><p className="mt-4 text-xl text-soft">New bookings show up here right away.</p></section>}
      <div className="flex flex-wrap gap-x-16 gap-y-10"><section className="min-w-0 flex-[999_1_min(100%,480px)]"><div className="mb-2 flex items-baseline justify-between gap-4"><h2 className="sub">Your day</h2><span className="text-mute">{day.length} {day.length === 1 ? 'visit' : 'visits'}, {done} done</span></div>
        {day.length ? <ol>{day.map((visit, i) => { const status = visitState(visit, now), on = visit.id === next?.id; return <li key={visit.id} className="flex gap-4"><b className="w-[84px] shrink-0 self-center text-right">{timeText(visit.startTime)}</b><div className="relative w-7 shrink-0"><span className="absolute left-[11px] w-1.5 bg-line" style={{ top: i ? 0 : '50%', bottom: i === day.length - 1 ? '50%' : 0 }} /><span className={`absolute left-0 top-[calc(50%-14px)] h-7 w-7 rounded-[9px] border-6 ${on ? 'border-blue bg-gold' : status === 'finished' ? 'border-blue bg-blue' : 'border-edge bg-card'}`} /></div>
          <Link href={`/doctor/consultations/${visit.id}`} className="my-1 flex min-w-0 flex-1 items-center gap-3.5 rounded-2xl p-2.5 hover:bg-wash"><Avatar person={visit.patient} size={52} /><span className="min-w-0"><b className="block text-lg">{visit.patient.first} {visit.patient.last}</b><span className="block text-mute">{kindText(visit)}. {visit.reason}{status === 'finished' ? '. Done' : status === 'missed' ? '. Didn’t happen' : ''}</span></span></Link></li>; })}</ol> : <p className="ruled pt-4 text-mute">Nothing booked for today.</p>}</section>
        <div className="min-w-0 flex-[1_1_330px]"><section className="soft p-7"><h2 className="sub">{unsent.length ? 'Summary not sent yet' : 'All summaries sent'}</h2>{unsent.length ? <ul className="mt-4 grid gap-5">{unsent.slice(0, 5).map((visit) => <li key={visit.id}><div className="mb-3 flex items-center gap-3.5"><Avatar person={visit.patient} size={56} /><div><p className="text-lg font-bold">{visit.patient.first} {visit.patient.last}</p><p className="text-mute">{whenText(visit, now)}</p></div></div><Link href={`/doctor/consultations/${visit.id}`} className="btn btn-sec w-full">Write summary</Link></li>)}</ul> : <p className="mt-2">Every finished visit has its notes.</p>}</section>
          {asked.length > 0 && <section className="px-7 pt-6"><h2 className="sub">{asked.length === 1 ? 'One refill to answer' : `${asked.length} refills to answer`}</h2><p className="mt-2">{asked.slice(0, 3).map(({ patient, medicine }) => `${patient.first}, ${medicine.name}`).join('; ')}</p><Link href="/doctor/requests" className="link">Answer</Link></section>}
          <section className="px-7 pt-6"><h2 className="sub">Time off</h2><p className="mt-2">{me.data.blocked.length ? `${me.data.blocked.slice(0, 3).map((date) => dayText(date, now)).join(', ')}${me.data.blocked.length > 3 ? ` and ${me.data.blocked.length - 3} more` : ''}. Patients can’t book then.` : 'None planned.'}</p><Link href="/doctor/schedule" className="inline-flex min-h-11 items-center font-bold text-link underline">Change my schedule</Link></section></div></div>
    </div>
  );
}
