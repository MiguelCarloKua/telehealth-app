'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api, useAction } from '@/lib/client';
import type { Slot } from '@/lib/slots';
import { dayText, relativeDay, timeText } from '@/lib/time';
import type { Visit } from '@/lib/types';
import { minutesUntil, visitState } from '@/lib/visits';
import { Icon } from './icons';
import { SlotPicker } from './SlotPicker';
import { Pair } from './people';
import { Problem } from './ui';

export const whenText = (visit: Pick<Visit, 'date' | 'startTime'>, now: Date) => `${relativeDay(visit.date, now)} at ${timeText(visit.startTime)}`;
export const kindText = (visit: Pick<Visit, 'type'>) => (visit.type === 'video' ? 'Video call' : 'Chat');
export const canUndo = (visit: Visit, now: Date) => !!visit.undoUntil && new Date(visit.undoUntil) > now;

/** The visit that comes next, with everything a patient can do about it. */
export function VisitPanel({ visit, now, changed }: { visit: Visit; now: Date; changed: () => void }) {
  const [mode, setMode] = useState<'rest' | 'note' | 'move' | 'cancel'>('rest');
  const [note, setNote] = useState(visit.note);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [done, setDone] = useState('');
  const { busy, error, setError, run } = useAction();
  const state = visitState(visit, now);
  const last = visit.doctor.last;
  const act = async (body: object, message: string) => { if (await run(() => api(`/appointments/${visit.id}`, 'PATCH', body))) { setMode('rest'); setDone(message); changed(); } };
  const go = (next: typeof mode) => () => { setMode(next); setError(''); };
  const back = (label: string) => <button type="button" className="btn btn-sec" onClick={go('rest')}>{label}</button>;
  const box = 'mt-6 max-w-xl border-t-2 border-[#2b4688] pt-5';
  const mins = minutesUntil(visit, now);

  const title = state === 'cancelled' ? 'No visit planned' : state === 'live' ? `Dr. ${last} is ready` : state === 'waiting' ? (mins > 0 ? `Starts in ${mins} ${mins === 1 ? 'minute' : 'minutes'}` : `Waiting for Dr. ${last}`) : whenText(visit, now);
  const about = `${kindText(visit)}${visit.own ? '' : ` for ${visit.patient.first}`} with Dr. ${visit.doctor.first} ${last}${visit.doctor.specialty ? `, ${visit.doctor.specialty}` : ''}. You wrote: “${visit.reason}”.`;

  return (
    <section aria-label="Your next visit" className="on panel flex flex-wrap items-center gap-x-12 gap-y-9 p-[clamp(26px,4.5vw,60px)]">
      <div className="min-w-0 flex-[999_1_min(100%,520px)]">
        <p role="status" className="mb-2.5 font-semibold text-gold">{state === 'cancelled' ? 'Visit cancelled' : done || (state === 'live' ? 'Your visit is on' : visit.own ? 'Your next visit' : `${visit.patient.first}’s next visit`)}</p>
        <h1 className="text-[clamp(2.5rem,6vw,4.875rem)] leading-none tracking-[-.015em]">{title}</h1>
        <p className="mt-5 text-xl text-soft">{state === 'cancelled' ? `Your time with Dr. ${last} is open to others again.` : <>{about} {state === 'upcoming' && 'You can join from 10 minutes before.'}</>}</p>
        {state === 'cancelled' && <div className="mt-6 flex flex-wrap gap-3">{canUndo(visit, now) && <button type="button" className="btn btn-go" disabled={busy} onClick={() => act({ action: 'restore' }, 'Your visit is back on')}>Undo</button>}<Link href="/patient/doctors" className="btn btn-sec">Book another time</Link></div>}
        {mode === 'rest' && (state === 'live' || state === 'waiting') && <div className="mt-6"><Link href={`/patient/consultations/${visit.id}`} className="btn btn-go">{state === 'live' ? <><Icon name={visit.type === 'video' ? 'video' : 'chat'} />Join now</> : 'Enter waiting room'}</Link></div>}
        {mode === 'rest' && (state === 'upcoming' || state === 'waiting') && (
          <div className="mt-3 flex flex-wrap gap-3 pt-3"><button type="button" className={`btn ${state === 'waiting' ? 'btn-sec' : 'btn-go'}`} onClick={go('note')}>{visit.note ? 'Change your note' : 'Add a note for the doctor'}</button><button type="button" className="btn btn-sec" onClick={go('move')}>Reschedule</button><button type="button" className="btn btn-sec" onClick={go('cancel')}>Cancel visit</button><a href={`/api/appointments/${visit.id}/calendar`} className="btn btn-sec"><Icon name="calendar" size={20} />Add to calendar</a></div>
        )}
        {mode === 'note' && <form className={box} onSubmit={(event) => { event.preventDefault(); act({ action: 'note', note }, note.trim() ? 'Your next visit. Note saved' : 'Your next visit. Note removed'); }}><label htmlFor="note" className="label">What should Dr. {last} know before you talk?</label><textarea id="note" rows={3} maxLength={1000} className="field" placeholder="For example, medicine you already took" value={note} onChange={(e) => setNote(e.target.value)} /><div className="mt-5 flex flex-wrap gap-3"><button className="btn btn-go" disabled={busy}>Save note</button>{back('Back')}</div></form>}
        {mode === 'move' && <div className={box}><SlotPicker doctorId={visit.doctor.id} visitId={visit.id} value={slot} onChange={setSlot} /><div className="mt-5 flex flex-wrap gap-3"><button type="button" className="btn btn-go" disabled={busy || !slot} onClick={() => act({ action: 'reschedule', ...slot }, 'Your next visit, moved')}>{slot ? `Move to ${dayText(slot.date, now)}, ${timeText(slot.startTime)}` : 'Pick a time'}</button>{back('Keep my time')}</div></div>}
        {mode === 'cancel' && <div className={box}><p className="text-xl font-bold">Cancel this visit?</p><p className="mt-1 text-soft">Your time opens up for someone else. You can undo for 10 minutes, if nobody takes it first.</p><div className="mt-5 flex flex-wrap gap-3"><button type="button" className="btn btn-go" onClick={go('rest')}>Keep my visit</button><button type="button" className="btn btn-sec" disabled={busy} onClick={() => act({ action: 'cancel' }, '')}>Yes, cancel it</button></div></div>}
        <div className="mt-4"><Problem light>{error}</Problem></div>
      </div>
      <div className="flex-[1_1_300px]"><Pair patient={visit.patient} doctor={visit.doctor} size={124} joined={state !== 'cancelled'} labels={[visit.own ? 'You' : visit.patient.first, `Dr. ${last}`]} /></div>
    </section>
  );
}
