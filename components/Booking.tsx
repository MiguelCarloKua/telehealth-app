'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { api, useAction } from '@/lib/client';
import { feeText } from '@/lib/money';
import type { Slot } from '@/lib/slots';
import { dayText, timeText } from '@/lib/time';
import type { DoctorCard, Visit } from '@/lib/types';
import { Icon } from './icons';
import { PersonPicker, usePeople } from './PersonPicker';
import { SlotPicker } from './SlotPicker';
import { Problem } from './ui';

const KINDS = [['video', 'Video call'], ['live_chat', 'Chat']] as const;
/** Books one visit. The address can carry a reason, a person, a day and a kind of visit, so "Book again" starts filled in. */
export function Booking({ doctor, now, day, booked }: { doctor: DoctorCard; now: Date; day?: string | null; booked: () => void }) {
  const query = useSearchParams(), wanted = query.get('type'), people = usePeople();
  const [slot, setSlot] = useState<Slot | null>(day && day !== doctor.next?.date ? null : doctor.next);
  const [type, setType] = useState<Visit['type']>(doctor.offers.find((kind) => kind === wanted) ?? doctor.offers[0]);
  const [reason, setReason] = useState((query.get('reason') ?? '').slice(0, 500)), [person, setPerson] = useState(query.get('for'));
  const [visit, setVisit] = useState<Visit | null>(null);
  const { busy, error, setError, run } = useAction();
  const who = people.find(({ id }) => id === person) ?? people[0], other = who && who.id !== people[0].id ? who : null;
  const when = slot && `${dayText(slot.date, now)}, ${timeText(slot.startTime)}`;
  const book = (event: React.FormEvent) => {
    event.preventDefault();
    if (!reason.trim()) { document.getElementById('why')?.focus(); return setError('Write what the visit is about, so the doctor can prepare.'); }
    run(async () => { setVisit(await api<Visit>('/appointments', 'POST', { doctorId: doctor.id, ...slot, type, reason, for: other?.id })); booked(); });
  };
  if (visit) return <div className="rise"><p role="status" className="font-semibold text-gold">Booked{visit.own ? '' : ` for ${visit.patient.first}`}</p><h2 className="mt-1.5 text-4xl">{dayText(visit.date, now)}, {timeText(visit.startTime)}</h2><p className="mb-6 mt-3.5 text-soft">{visit.type === 'video' ? 'Video call' : 'Chat'} with Dr. {doctor.first} {doctor.last}. It’s on your home page now.</p><div className="grid gap-3"><Link href="/patient/dashboard" className="btn btn-go">Go to home</Link><a href={`/api/appointments/${visit.id}/calendar`} className="btn btn-sec"><Icon name="calendar" size={20} />Add to my calendar</a></div></div>;
  if (!doctor.next) return <><h2 className="text-[1.8125rem]">Dr. {doctor.last} has no free times</h2><p className="mb-5 mt-3 text-soft">Every time in the next four weeks is taken, or they’re not open then. Pick another doctor, or wait for a full day.</p><SlotPicker doctorId={doctor.id} value={null} onChange={() => {}} day={day} wait={{ person: other?.id ?? null }} /></>;
  // On a wide screen only the middle scrolls, so the button is always in view.
  return (
    <form onSubmit={book} className="flex min-h-0 flex-col lg:max-h-[calc(100vh-76px)]">
      <h2 className="mb-4 text-[1.8125rem]">Free times with Dr. {doctor.first} {doctor.last}</h2>
      <div className="-mx-2 min-h-0 flex-1 overflow-auto px-2 pb-1 lg:min-h-60">
      {people.length > 1 && <div className="mb-5"><p className="mb-2 font-bold">Who is this for?</p><PersonPicker people={people} value={who?.id ?? null} onChange={setPerson} /></div>}
      <SlotPicker doctorId={doctor.id} value={slot} onChange={setSlot} day={day} wait={{ person: other?.id ?? null }} />
      </div>
      <p className="mb-2 mt-3 font-bold">How</p>{doctor.offers.length > 1 ? <div className="grid grid-cols-2 gap-2">{KINDS.map(([value, label]) => <button key={value} type="button" className="pick" aria-pressed={type === value} onClick={() => setType(value)}>{label}</button>)}</div> : <p>{type === 'video' ? 'Video calls' : 'Chat'} only</p>}
      <label htmlFor="why" className="label mt-3">What is it about?</label><textarea id="why" rows={2} maxLength={500} className="field" placeholder="Persistent headache and slight fever" value={reason} onChange={(e) => setReason(e.target.value)} />
      <p className="mt-3"><b>{doctor.fee === null ? 'Ask about the fee' : doctor.fee === 0 ? 'Free' : feeText(doctor.fee)}</b>{doctor.fee !== 0 && <span className="text-soft">, paid to the doctor</span>}</p>
      <div className="mt-3"><Problem light>{error}</Problem></div>
      <button className="btn btn-go mt-4 !min-h-14 w-full" disabled={busy || !slot}>{busy ? 'Booking…' : when ? `Book ${when}` : 'Pick a time'}</button>
    </form>
  );
}
