'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AreaSelect } from '@/components/AreaSelect';
import { Icon } from '@/components/icons';
import { Avatar } from '@/components/people';
import { SlotPicker } from '@/components/SlotPicker';
import { Field, Loading, Problem } from '@/components/ui';
import { api, useAction, useApi, useNow } from '@/lib/client';
import type { Slot } from '@/lib/slots';
import { dayText, timeText } from '@/lib/time';
import type { DoctorCard, Visit } from '@/lib/types';

function Booking({ doctor, now, booked }: { doctor: DoctorCard; now: Date; booked: () => void }) {
  const query = useSearchParams();
  const [slot, setSlot] = useState<Slot | null>(doctor.next);
  const [type, setType] = useState<Visit['type']>('video');
  const [reason, setReason] = useState((query.get('reason') ?? '').slice(0, 500));
  const [visit, setVisit] = useState<Visit | null>(null);
  const { busy, error, setError, run } = useAction();
  const when = slot && `${dayText(slot.date, now)}, ${timeText(slot.startTime)}`;
  const book = (event: React.FormEvent) => {
    event.preventDefault();
    if (!reason.trim()) return setError('Write what the visit is about, so the doctor can prepare.');
    run(async () => { setVisit(await api<Visit>('/appointments', 'POST', { doctorId: doctor.id, ...slot, type, reason })); booked(); });
  };
  if (visit) return <div className="rise"><p role="status" className="font-semibold text-gold">Booked</p><h2 className="mt-1.5 text-4xl">{dayText(visit.date, now)}, {timeText(visit.startTime)}</h2><p className="mb-6 mt-3.5 text-soft">{visit.type === 'video' ? 'Video call' : 'Chat'} with Dr. {doctor.first} {doctor.last}. It’s on your home page now.</p><Link href="/patient/dashboard" className="btn btn-go w-full">Go to home</Link></div>;
  if (!doctor.next) return <><h2 className="text-[29px]">Dr. {doctor.last} has no free times</h2><p className="mt-3 text-soft">Nothing is open in the next four weeks. Pick another doctor from the list.</p></>;
  return (
    <form onSubmit={book}>
      <h2 className="mb-4 text-[29px]">Free times with Dr. {doctor.first} {doctor.last}</h2>
      <SlotPicker doctorId={doctor.id} value={slot} onChange={setSlot} />
      <p className="mb-2 mt-4 font-bold">How</p><div className="grid grid-cols-2 gap-2">{([['video', 'Video call'], ['live_chat', 'Chat']] as const).map(([value, label]) => <button key={value} type="button" className="pick" aria-pressed={type === value} onClick={() => setType(value)}>{label}</button>)}</div>
      <label htmlFor="why" className="label mt-4">What is it about?</label><textarea id="why" rows={2} maxLength={500} className="field" placeholder="Persistent headache and slight fever" value={reason} onChange={(e) => setReason(e.target.value)} />
      <div className="mt-3"><Problem light>{error}</Problem></div>
      <button className="btn btn-go mt-4 !min-h-14 w-full" disabled={busy || !slot}>{busy ? 'Booking…' : when ? `Book ${when}` : 'Pick a time'}</button>
    </form>
  );
}

function Finder() {
  const now = useNow();
  const query = useSearchParams();
  const { data, error, reload } = useApi<{ area: string | null; doctors: DoctorCard[] }>('/doctors');
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState(query.get('doctor'));
  const saving = useAction();
  if (!data || !now) return <Loading error={error} retry={reload} />;
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const list = data.doctors.filter((doctor) => { const all = `dr. ${doctor.first} ${doctor.last} ${doctor.specialty} ${doctor.treats.join(' ')} ${doctor.place ?? ''}`.toLowerCase(); return words.every((word) => all.includes(word)); });
  const doctor = data.doctors.find(({ id }) => id === chosen) ?? list.find(({ next }) => next) ?? list[0];
  return (
    <div className="wrap pb-16 pt-9">
      <h1 className="title">{data.area ? `Doctors near ${data.area}` : 'Find a doctor'}</h1>
      <div className="my-6 flex flex-wrap gap-3.5">
        <div className="flex-[1_1_250px]"><Field label="Your area">{(id) => <AreaSelect id={id} value={data.area} onChange={(area) => saving.run(async () => { await api('/me', 'PATCH', { area }); await reload(); })} />}</Field></div>
        <div className="flex-[2_1_280px]"><Field label="Symptom, name or specialty">{(id) => <input id={id} type="search" className="field" placeholder="Try “headache”" value={search} onChange={(e) => { setSearch(e.target.value); setChosen(null); }} />}</Field></div>
      </div>
      <Problem>{saving.error}</Problem>
      <div className="flex flex-wrap items-start gap-x-12 gap-y-8">
        <div className="min-w-0 flex-[999_1_min(100%,560px)]">
          <ol className="relative">{data.area && list.length > 1 && <li aria-hidden="true" className="absolute bottom-12 left-[30px] top-12 w-1.5 bg-line" />}
            {list.map((item) => { const on = item.id === doctor?.id; return (
              <li key={item.id} className="relative flex gap-[clamp(10px,2vw,24px)]">
                {data.area && <span className={`w-[66px] shrink-0 self-center rounded-2xl border-4 border-ground py-2 text-center text-lg font-bold leading-tight ${on ? 'bg-gold text-navy' : 'bg-card'}`}>{item.km === null ? '?' : item.km < 1 ? '<1' : item.km.toFixed(1)}<span className="block text-[15px] font-semibold">km</span></span>}
                <button type="button" aria-pressed={on} onClick={() => { setChosen(item.id); if (window.innerWidth < 1000) document.getElementById('book')?.scrollIntoView(); }} className={`my-[7px] flex min-w-0 flex-1 flex-wrap items-center gap-x-[18px] gap-y-3 rounded-[22px] border-3 bg-card p-[18px] text-left transition-colors ${on ? 'border-link' : 'border-line hover:border-edge'}`}>
                  <Avatar person={item} size={76} doctor />
                  <span className="min-w-0 flex-[1_1_210px]"><span className="head block text-[22px] font-semibold">Dr. {item.first} {item.last}</span><span className="block">{item.specialty}{item.years ? `, ${item.years} years` : ''}</span>{item.place && <span className="block text-base text-mute">{item.place}</span>}{item.rating && <span className="block text-base">Rated {item.rating.average} of 5 by {item.rating.count} {item.rating.count === 1 ? 'patient' : 'patients'}</span>}{item.treats.length > 0 && <span className="mt-1.5 block text-base"><b>Treats</b> {item.treats.join(', ')}</span>}</span>
                  <span className="leading-snug"><span className="block text-[15px] text-mute">Next free</span><b>{item.next ? <>{dayText(item.next.date, now)},<br />{timeText(item.next.startTime)}</> : 'No free times'}</b></span>
                </button>
              </li>); })}
          </ol>
          {!list.length && <div className="py-5"><p className="mb-4">No doctor here lists “{search}”. Try a simpler word, or ask MedAI who to see.</p><Link href={`/patient/ai?q=${encodeURIComponent(search)}`} className="btn btn-pri">Ask MedAI</Link></div>}
          {data.area && list.length > 0 && <p className="mt-4 text-base text-mute">Distances are straight lines from the middle of {data.area}.</p>}
        </div>
        {doctor && <section id="book" aria-label="Book a visit" className="on panel mt-[7px] min-w-0 flex-[1_1_370px] scroll-mt-4 p-[clamp(20px,2.5vw,32px)] lg:sticky lg:top-4"><Booking key={doctor.id} doctor={doctor} now={now} booked={reload} /></section>}
      </div>
      {doctor && <a href="#book" className="btn btn-pri sticky bottom-3 mt-6 flex w-full lg:hidden"><Icon name="calendar" />See times with Dr. {doctor.last}</a>}
    </div>
  );
}
export const FindDoctor = () => <Suspense fallback={<Loading />}><Finder /></Suspense>;
