'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/icons';
import { Pair } from '@/components/people';
import { NoteBody, PrescriptionBody } from '@/components/RecordParts';
import { Loading, Problem } from '@/components/ui';
import { kindText } from '@/components/VisitPanel';
import { api, useAction, useApi, useNow } from '@/lib/client';
import { againLink } from '@/lib/links';
import { feeText } from '@/lib/money';
import type { Slot } from '@/lib/slots';
import { dayNumber, dayText, longDayText, monthName, timeText, weekday } from '@/lib/time';
import type { Note, Prescription, Visit } from '@/lib/types';
import { visitState } from '@/lib/visits';

export interface VisitDetail { visit: Visit; note: Note | null; prescriptions: Prescription[]; rating: { stars: number; reason: string } | null; next: Slot | null; followUp: Slot | null; paper: { birthday: string | null; license: string } }

const Star = ({ on }: { on: boolean }) => <svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill={on ? '#ffbe2e' : 'none'} stroke="currentColor" strokeWidth="1.500" strokeLinejoin="round"><path d="m12 3 2.700 5.800 6.300.800-4.600 4.400 1.200 6.300L12 17.200l-5.600 3.100 1.200-6.300L3 9.600l6.300-.800z" /></svg>;
function Rate({ detail, reload }: { detail: VisitDetail; reload: () => void }) {
  const [stars, setStars] = useState(0), [reason, setReason] = useState('');
  const { busy, error, setError, run } = useAction();
  if (detail.rating) return <section className="soft p-7"><h2 className="sub">Your rating</h2><p className="mt-3 flex" role="img" aria-label={`${detail.rating.stars} of 5 stars`}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} on={n <= detail.rating!.stars} />)}</p>{detail.rating.reason && <p className="mt-2">{detail.rating.reason}</p>}</section>;
  return (
    <form className="soft p-7" onSubmit={(event) => { event.preventDefault(); if (!stars) return setError('Pick a star first.'); run(async () => { await api('/ratings', 'POST', { visitId: detail.visit.id, stars, reason }); reload(); }); }}>
      <h2 className="sub">How was your visit?</h2><div className="-ml-2 my-3 flex">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className="grid h-[50px] w-[50px] place-items-center rounded-xl hover:bg-line" aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`} aria-pressed={stars === n} onClick={() => { setStars(n); setError(''); }}><Star on={n <= stars} /></button>)}</div>
      <label htmlFor="rate-why" className="label">Why?</label><textarea id="rate-why" rows={2} maxLength={1000} placeholder="Optional" className="field" value={reason} onChange={(e) => setReason(e.target.value)} /><p className="mb-3.5 mt-1.5 text-base text-mute">Other patients can read this on Dr. {detail.visit.doctor.last}’s profile. Your name shows only if you <Link href="/patient/settings/privacy" className="underline">allow it</Link>. Leave out private details.</p><button className="btn btn-sec" disabled={busy}>Send rating</button><div className="mt-2"><Problem>{error}</Problem></div>
    </form>
  );
}
function FollowUp({ detail }: { detail: VisitDetail }) {
  const { visit, note, followUp } = detail;
  const [booked, setBooked] = useState<Visit | null>(null);
  const { busy, error, run } = useAction();
  if (!note?.followUp) return null;
  return <section className="on panel p-7"><p className="font-semibold text-gold">Follow-up</p><p className="head mb-2 mt-1 text-4xl">{weekday(note.followUp)}, {dayNumber(note.followUp)} {monthName(note.followUp)}</p>
    {booked ? <p role="status" className="flex min-h-[50px] items-center gap-2.5 font-bold text-gold"><Icon name="check" />Booked for {dayText(booked.date)}, {timeText(booked.startTime)}</p> : followUp ? <><p className="mb-5 text-soft">Dr. {visit.doctor.last} is free {followUp.date === note.followUp ? `at ${timeText(followUp.startTime)}` : `next on ${dayText(followUp.date)}, ${timeText(followUp.startTime)}`}.</p><button type="button" className="btn btn-go w-full" disabled={busy} onClick={() => run(async () => setBooked(await api<Visit>('/appointments', 'POST', { doctorId: visit.doctor.id, ...followUp, type: visit.type, reason: `Follow-up: ${visit.reason}`.slice(0, 500), for: visit.own ? undefined : visit.patient.id })))}>Book the follow-up</button></> : <p className="text-soft">Dr. {visit.doctor.last} has no open times around then yet.</p>}<div className="mt-2"><Problem light>{error}</Problem></div></section>;
}
export function VisitSummary({ id }: { id: string }) {
  const now = useNow();
  const { data, error, reload } = useApi<VisitDetail>(`/appointments/${id}`);
  if (!data || !now) return <Loading error={error} retry={reload} />;
  const { visit, note, prescriptions } = data;
  const finished = visitState(visit, now) === 'finished';
  return (
    <div className="wrap pb-16 pt-9">
      <div className="mb-9 flex flex-wrap items-center justify-between gap-x-10 gap-y-5"><div className="flex-[1_1_420px]"><p className="mb-2 text-mute">{longDayText(visit.date)}. {kindText(visit)}, {timeText(visit.startTime)}</p><h1 className="title">{visit.own ? 'Your' : `${visit.patient.first}’s`} visit with Dr. {visit.doctor.last}</h1></div><Pair patient={visit.patient} doctor={visit.doctor} size={84} /></div>
      <div className="flex flex-wrap items-start gap-x-14 gap-y-9">
        <div className="min-w-0 flex-[999_1_min(100%,520px)]"><h2 className="sub">What the doctor wrote</h2>{note ? <NoteBody note={note} /> : <p className="ruled pt-4 text-mute">{finished ? `Dr. ${visit.doctor.last} hasn’t added notes yet. We’ll tell you when they’re in.` : 'Notes show up here after the visit.'}</p>}
          {prescriptions.map((prescription) => <div key={prescription.id} className="mt-9"><h2 className="sub">Prescription</h2><PrescriptionBody prescription={prescription} /></div>)}</div>
        {finished && <div className="grid min-w-0 flex-[1_1_360px] gap-5"><FollowUp detail={data} />
          <section className="px-1"><h2 className="sub">This visit</h2><div className="ruled grid gap-3 pt-4"><Link href={againLink(visit)} className="btn btn-pri"><Icon name="plus" />Book this again</Link><Link href={`/patient/print/visit/${visit.id}`} className="btn btn-sec"><Icon name="print" />Print or save as PDF</Link>{visit.status === 'completed' && visit.fee !== null && <Link href={`/patient/print/receipt/${visit.id}`} className="btn btn-sec">Receipt, {feeText(visit.fee)}</Link>}</div></section>
          {visit.status === 'completed' && <Rate detail={data} reload={reload} />}</div>}
      </div>
    </div>
  );
}
