'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/icons';
import { Avatar } from '@/components/people';
import { SlotPicker } from '@/components/SlotPicker';
import { Loading, Problem } from '@/components/ui';
import { kindText, whenText } from '@/components/VisitPanel';
import { api, useAction, useApi, useNow } from '@/lib/client';
import type { Hours, Slot } from '@/lib/slots';
import { addDays, dayKey, dayText, fromMinutes, monthName, timeText, toMinutes, weekday } from '@/lib/time';
import type { Me, Visit } from '@/lib/types';
import { visitState } from '@/lib/visits';

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
function Upcoming({ visit, now, reload }: { visit: Visit; now: Date; reload: () => void }) {
  const [mode, setMode] = useState<'move' | 'cancel' | null>(null), [slot, setSlot] = useState<Slot | null>(null);
  const { busy, error, run } = useAction();
  const act = (body: object) => run(async () => { await api(`/appointments/${visit.id}`, 'PATCH', body); setMode(null); reload(); });
  return (
    <li className="border-b border-line py-4"><div className="flex flex-wrap items-center gap-x-6 gap-y-3"><Avatar person={visit.patient} size={52} /><div className="min-w-0 flex-[1_1_240px]"><p className="text-lg font-bold">{whenText(visit, now)}</p><p className="text-mute">{visit.patient.first} {visit.patient.last}. {kindText(visit)}. {visit.reason}</p></div>
      <div className="flex flex-wrap gap-2"><Link href={`/doctor/consultations/${visit.id}`} className="btn btn-sec">Open</Link>{visitState(visit, now) !== 'live' && <><button type="button" className="btn btn-sec" aria-expanded={mode === 'move'} onClick={() => setMode(mode === 'move' ? null : 'move')}>Move</button><button type="button" className="btn btn-sec" aria-expanded={mode === 'cancel'} onClick={() => setMode(mode === 'cancel' ? null : 'cancel')}>Cancel</button></>}</div></div>
      {mode === 'move' && <div className="on panel mt-4 max-w-xl p-6"><SlotPicker doctorId={visit.doctor.id} visitId={visit.id} value={slot} onChange={setSlot} /><div className="mt-5 flex flex-wrap gap-3"><button type="button" className="btn btn-go" disabled={!slot || busy} onClick={() => act({ action: 'reschedule', ...slot })}>{slot ? `Move to ${dayText(slot.date, now)}, ${timeText(slot.startTime)}` : 'Pick a time'}</button><button type="button" className="btn btn-sec" onClick={() => setMode(null)}>Keep this time</button></div></div>}
      {mode === 'cancel' && <div className="soft mt-4 flex max-w-xl flex-wrap items-center gap-3 p-5"><p className="w-full">Cancel this visit? {visit.patient.first} is told right away.</p><button type="button" className="btn btn-pri" onClick={() => setMode(null)}>Keep the visit</button><button type="button" className="btn btn-sec" disabled={busy} onClick={() => act({ action: 'cancel' })}>Yes, cancel it</button></div>}<Problem>{error}</Problem></li>
  );
}
function WeekHours({ me, saved }: { me: Me; saved: () => void }) {
  const [hours, setHours] = useState<Hours[]>(me.hours), [done, setDone] = useState(false);
  const { busy, error, run } = useAction();
  const change = (next: Hours[]) => { setHours(next); setDone(false); };
  return (
    <form onSubmit={(event) => { event.preventDefault(); run(async () => { await api('/me', 'PATCH', { hours }); setDone(true); saved(); }); }}><ul className="ruled">{WEEK.map((day) => { const own = hours.filter(({ dayOfWeek }) => dayOfWeek === day); return (
      <li key={day} className="flex min-h-[74px] flex-wrap items-center gap-x-4 gap-y-2 border-b border-line py-2.5"><label className="flex min-h-11 w-40 cursor-pointer items-center gap-3 font-bold"><input type="checkbox" className="check" checked={own.length > 0} onChange={(e) => change(e.target.checked ? [...hours, { dayOfWeek: day, startTime: '09:00', endTime: '17:00' }] : hours.filter(({ dayOfWeek }) => dayOfWeek !== day))} />{day}</label>
        {own.length ? <div className="grid gap-2">{own.map((slot, i) => <div key={i} className="flex flex-wrap items-center gap-2">{(['startTime', 'endTime'] as const).map((key, n) => <span key={key} className="flex items-center gap-2">{n === 1 && 'to'}<input type="time" step={1800} required aria-label={`${day} ${n ? 'end' : 'start'}${i ? ` ${i + 1}` : ''}`} className="field !w-[8.5rem] !px-2.5" value={slot[key]} onChange={(e) => change(hours.map((item) => (item === slot ? { ...item, [key]: e.target.value } : item)))} /></span>)}{i > 0 ? <button type="button" className="icon-btn" aria-label={`Remove these hours on ${day}`} onClick={() => change(hours.filter((item) => item !== slot))}><Icon name="close" size={20} /></button> : own.length < 3 && toMinutes(own.at(-1)!.endTime) <= 20 * 60 && <button type="button" className="icon-btn" aria-label={`Add more hours on ${day}`} onClick={() => { const from = toMinutes(own.at(-1)!.endTime) + 60; change([...hours, { dayOfWeek: day, startTime: fromMinutes(from), endTime: fromMinutes(Math.min(from + 180, 23 * 60 + 30)) }]); }}><Icon name="plus" size={20} /></button>}</div>)}</div> : <span className="text-mute">Closed</span>}</li>); })}</ul>
      <div className="mt-4 flex items-center gap-4"><button className="btn btn-pri" disabled={busy}>Save hours</button><span role="status" className="font-bold">{done && 'Saved'}</span></div><div className="mt-2"><Problem>{error}</Problem></div></form>
  );
}
function TimeOff({ me, today, visits, saved }: { me: Me; today: string; visits: Visit[]; saved: () => void }) {
  const [month, setMonth] = useState(today.slice(0, 7)), [blocked, setBlocked] = useState(me.blocked);
  const { busy, error, run } = useAction();
  const first = `${month}-01`, start = addDays(first, -WEEK.indexOf(weekday(first)));
  const all = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const days = all[35].startsWith(month) ? all : all.slice(0, 35);
  const turn = (by: number) => setMonth(addDays(`${month}-15`, by * 30).slice(0, 7));
  const toggle = (day: string) => run(async () => { const next = blocked.includes(day) ? blocked.filter((item) => item !== day) : [...blocked, day]; await api('/me', 'PATCH', { blocked: next }); setBlocked(next); saved(); });
  const clash = visits.filter(({ date }) => blocked.includes(date));
  return (
    <div className="ruled pt-4"><div className="mb-2 flex items-center justify-between"><button type="button" className="icon-btn disabled:opacity-35" aria-label="Earlier month" disabled={month <= today.slice(0, 7)} onClick={() => turn(-1)}><Icon name="back" /></button><p className="text-lg font-bold" aria-live="polite">{monthName(first)} {month.slice(0, 4)}</p><button type="button" className="icon-btn" aria-label="Later month" onClick={() => turn(1)}><span className="rotate-180"><Icon name="back" /></span></button></div>
      <div className="grid grid-cols-7 gap-1.5 text-center">{WEEK.map((day) => <span key={day} className="text-[0.9375rem] font-semibold text-mute" aria-hidden="true">{day.slice(0, 3)}</span>)}{days.map((day) => { const inside = day.startsWith(month), off = blocked.includes(day), has = visits.some(({ date }) => date === day); return inside ? <button key={day} type="button" className="pick !min-h-12 !px-0" disabled={day < today || busy} aria-pressed={off} aria-label={`${dayText(day)}${off ? ', time off' : ''}${has ? ', has visits' : ''}`} onClick={() => toggle(day)}>{Number(day.slice(8))}{has && <span className="mx-auto block h-1.5 w-1.5 rounded-full bg-current" />}</button> : <span key={day} />; })}</div>
      <p className="mt-3 text-base text-mute">Tap a day to take it off. A dot means you have visits.</p>{clash.length > 0 && <p role="status" className="mt-3 font-bold">You still have {clash.length} {clash.length === 1 ? 'visit' : 'visits'} on your days off. Move or cancel {clash.length === 1 ? 'it' : 'them'} above.</p>}<Problem>{error}</Problem></div>
  );
}
export function Schedule() {
  const now = useNow();
  const me = useApi<Me>('/me'), approved = me.data?.approval === 'approved', visits = useApi<Visit[]>(approved ? '/appointments' : null, 15_000);
  if (!now || !me.data || (approved && !visits.data)) return <Loading error={me.error || visits.error} retry={() => { me.reload(); visits.reload(); }} />;
  const ahead = (visits.data ?? []).filter((visit) => ['upcoming', 'waiting', 'live'].includes(visitState(visit, now)));
  return (
    <div className="wrap pb-16 pt-9"><h1 className="title">Your schedule</h1>
      <section className="mt-8"><h2 className="sub">Coming up</h2><ul className="ruled">{ahead.map((visit) => <Upcoming key={visit.id} visit={visit} now={now} reload={visits.reload} />)}</ul>{!ahead.length && <p className="pt-4 text-mute">{approved ? 'Nothing booked.' : 'Patients can book you once your license is approved.'}</p>}</section>
      <div className="mt-12 grid gap-x-16 gap-y-12 lg:grid-cols-2 [&>*]:min-w-0"><section><h2 className="sub">Hours each week</h2><WeekHours me={me.data} saved={me.reload} /><Link href="/doctor/settings/practice" className="link mt-3">Breaks and kinds of visit</Link></section><section><h2 className="sub">Time off</h2><TimeOff me={me.data} today={dayKey(now)} visits={ahead} saved={me.reload} /></section></div></div>
  );
}
