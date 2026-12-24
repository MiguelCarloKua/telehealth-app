'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AreaSelect } from '@/components/AreaSelect';
import { Booking } from '@/components/Booking';
import { Icon } from '@/components/icons';
import { Avatar } from '@/components/people';
import { SaveDoctor } from '@/components/SaveDoctor';
import { Field, Loading, Problem } from '@/components/ui';
import { api, useAction, useApi, useNow } from '@/lib/client';
import { LANGUAGES } from '@/lib/languages';
import { feeText, peso } from '@/lib/money';
import { BOOKING_DAYS } from '@/lib/slots';
import { addDays, dayKey, dayText, isDayKey, relativeDay, timeText } from '@/lib/time';
import type { DoctorCard } from '@/lib/types';

const NONE = { day: '', type: '', language: '', fee: '', saved: '' };
type Filters = typeof NONE;
const KIND: Record<string, string> = { video: 'Video calls', live_chat: 'Chat' };
/** What every filter does, in one place. */
const matches = (doctor: DoctorCard, { day, type, language, fee, saved }: Filters) =>
  (!day || doctor.openDays.includes(day)) && (!type || doctor.offers.includes(type as DoctorCard['offers'][number])) && (!language || doctor.languages.includes(language)) &&
  (!fee || (doctor.fee !== null && doctor.fee <= Number(fee))) && (!saved || doctor.saved);

function FilterRow({ value, onChange, now, count }: { value: Filters; onChange: (value: Filters) => void; now: Date; count: number }) {
  const [open, setOpen] = useState(false), used = Object.values(value).filter(Boolean).length;
  const select = (key: keyof Filters, label: string, any: string, options: [string, string][]) => <Field label={label}>{(id) => <select id={id} className="field" value={value[key]} onChange={(e) => onChange({ ...value, [key]: e.target.value })}><option value="">{any}</option>{options.map(([option, text]) => <option key={option} value={option}>{text}</option>)}</select>}</Field>;
  const today = dayKey(now);
  return <div className="mb-6"><button type="button" className="btn btn-sec sm:!hidden" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide filters' : used ? `Filters, ${used} on` : 'Filters'}</button>
    <div className={`grid grid-cols-2 gap-3.5 max-sm:mt-4 sm:grid-cols-3 lg:grid-cols-5 ${open ? '' : 'max-sm:hidden'}`}>
      {select('day', 'Day', 'Any day', Array.from({ length: BOOKING_DAYS }, (_, i) => { const day = addDays(today, i); return [day, relativeDay(day, now)]; }))}
      {select('type', 'How', 'Video or chat', Object.entries(KIND))}{select('language', 'Language', 'Any language', LANGUAGES.map((name) => [name, name]))}
      {select('fee', 'Highest fee', 'Any fee', [500, 750, 1000, 1500].map((fee) => [String(fee), peso(fee)]))}{select('saved', 'Show', 'All doctors', [['yes', 'Only saved']])}</div>
    {used > 0 && <p className="mt-2 flex flex-wrap items-center gap-x-4" role="status">{count} {count === 1 ? 'doctor fits' : 'doctors fit'}.{value.fee && ' Doctors who don’t list a fee are left out.'} <button type="button" className="link" onClick={() => onChange(NONE)}>Clear filters</button></p>}</div>;
}
const Km = ({ km, on }: { km: number | null; on: boolean }) => <span className={`w-[66px] shrink-0 self-center rounded-2xl border-4 border-ground py-2 text-center text-lg font-bold leading-tight ${on ? 'bg-gold text-navy' : 'bg-card'}`}>{km === null ? '?' : km < 1 ? '<1' : km.toFixed(1)}<span className="block text-[0.9375rem] font-semibold">km</span></span>;

function Finder() {
  const now = useNow();
  const query = useSearchParams(), asked = query.get('day');
  const { data, error, reload } = useApi<{ area: string | null; doctors: DoctorCard[] }>('/doctors');
  const [search, setSearch] = useState(''), [filters, setFilters] = useState(NONE);
  const [chosen, setChosen] = useState(query.get('doctor'));
  const saving = useAction();
  if (!data || !now) return <Loading error={error} retry={reload} />;
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const list = data.doctors.filter((doctor) => { const all = `dr. ${doctor.first} ${doctor.last} ${doctor.specialty} ${doctor.treats.join(' ')} ${doctor.place ?? ''}`.toLowerCase(); return words.every((word) => all.includes(word)) && matches(doctor, filters); });
  const doctor = data.doctors.find(({ id }) => id === chosen) ?? list.find(({ next }) => next) ?? list[0];
  const day = filters.day || (isDayKey(asked) && doctor?.id === query.get('doctor') ? asked : null), filtered = Object.values(filters).some(Boolean);
  return (
    <div className="wrap pb-16 pt-9">
      <h1 className="title">{data.area ? `Doctors near ${data.area}` : 'Find a doctor'}</h1>
      <div className="mb-4 mt-6 flex flex-wrap gap-3.5">
        <div className="flex-[1_1_250px]"><Field label="Your area">{(id) => <AreaSelect id={id} value={data.area} onChange={(area) => saving.run(async () => { await api('/me', 'PATCH', { area }); await reload(); })} />}</Field></div>
        <div className="flex-[2_1_280px]"><Field label="Symptom, name or specialty">{(id) => <input id={id} type="search" className="field" placeholder="Try “headache”" value={search} onChange={(e) => { setSearch(e.target.value); setChosen(null); }} />}</Field></div>
      </div>
      <FilterRow value={filters} now={now} count={list.length} onChange={(next) => { setFilters(next); setChosen(null); if (next.saved !== filters.saved) reload(); }} />
      <Problem>{saving.error}</Problem>
      <div className="flex flex-wrap items-start gap-x-12 gap-y-8">
        <div className="min-w-0 flex-[999_1_min(100%,560px)]">
          <ol className="relative">{data.area && list.length > 1 && <li aria-hidden="true" className="absolute bottom-12 left-[30px] top-12 w-1.5 bg-line" />}
            {list.map((item) => { const on = item.id === doctor?.id; return (
              <li key={item.id} className="relative flex gap-[clamp(10px,2vw,24px)]">
                {data.area && <Km km={item.km} on={on} />}
                <div className={`my-[7px] min-w-0 flex-1 rounded-[22px] border-3 bg-card transition-colors ${on ? 'border-link' : 'border-line hover:border-edge'}`}>
                  <button type="button" aria-pressed={on} onClick={() => { setChosen(item.id); if (window.innerWidth < 1000) document.getElementById('book')?.scrollIntoView(); }} className="flex w-full flex-wrap items-center gap-x-[18px] gap-y-3 rounded-[19px] p-[18px] pb-1.5 text-left">
                    <Avatar person={item} size={76} doctor />
                    <span className="min-w-0 flex-[1_1_210px]"><span className="head block text-[1.375rem] font-semibold">Dr. {item.first} {item.last}</span><span className="block">{item.specialty}{item.years ? `, ${item.years} years` : ''}</span>{item.place && <span className="block text-base text-mute">{item.place}</span>}{item.rating && <span className="block text-base">Rated {item.rating.average} of 5 by {item.rating.count} {item.rating.count === 1 ? 'patient' : 'patients'}</span>}{item.treats.length > 0 && <span className="mt-1.5 block text-base"><b>Treats</b> {item.treats.join(', ')}</span>}</span>
                    <span className="leading-snug"><span className="block text-[0.9375rem] text-mute">Next free</span><b>{item.next ? <>{dayText(item.next.date, now)},<br />{timeText(item.next.startTime)}</> : 'No free times'}</b><span className="mt-1 block">{feeText(item.fee)}</span></span>
                  </button>
                  <div className="flex items-center gap-6 px-[18px] pb-1.5"><Link href={`/patient/doctors/${item.id}`} className="link" aria-label={`Profile of Dr. ${item.last}`}>Profile</Link><SaveDoctor key={String(item.saved)} doctor={item} /></div>
                </div>
              </li>); })}
          </ol>
          {!list.length && <div className="py-5"><p className="mb-4">{filtered ? (search ? `No doctor here fits “${search}” with these filters.` : 'No doctor here fits these filters. Clear one, or try another day.') : `No doctor here lists “${search}”. Try a simpler word, or ask MedAI who to see.`}</p>{filtered ? <button type="button" className="btn btn-pri" onClick={() => setFilters(NONE)}>Clear filters</button> : <Link href={`/patient/ai?q=${encodeURIComponent(search)}`} className="btn btn-pri">Ask MedAI</Link>}</div>}
          {data.area && list.length > 0 && <p className="mt-4 text-base text-mute">Distances are straight lines from the middle of {data.area}.</p>}
        </div>
        {doctor && <section id="book" aria-label="Book a visit" className="on panel mt-[7px] min-w-0 flex-[1_1_370px] scroll-mt-4 p-[clamp(20px,2.5vw,32px)] lg:sticky lg:top-4"><Booking key={`${doctor.id}${day ?? ''}`} doctor={doctor} now={now} day={day} booked={reload} /></section>}
      </div>
      {doctor && <a href="#book" className="btn btn-pri sticky bottom-3 mt-6 flex w-full lg:hidden"><Icon name="calendar" />See times with Dr. {doctor.last}</a>}
    </div>
  );
}
export const FindDoctor = () => <Suspense fallback={<Loading />}><Finder /></Suspense>;
