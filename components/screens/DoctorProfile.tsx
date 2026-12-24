'use client';
import Link from 'next/link';
import { Suspense } from 'react';
import { Booking } from '@/components/Booking';
import { Icon } from '@/components/icons';
import { Avatar } from '@/components/people';
import { SaveDoctor } from '@/components/SaveDoctor';
import { Fact, Loading } from '@/components/ui';
import { useApi, useNow } from '@/lib/client';
import { feeText } from '@/lib/money';
import { timeText } from '@/lib/time';
import type { DoctorProfile as Profile } from '@/lib/types';

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const Stars = ({ count, size = 20 }: { count: number; size?: number }) => <span role="img" aria-label={`${count} of 5 stars`} className="inline-flex">{[1, 2, 3, 4, 5].map((n) => <span key={n} className={n <= count ? '[&_path]:fill-gold' : ''}><Icon name="star" size={size} /></span>)}</span>;
function Ratings({ doctor }: { doctor: Profile }) {
  if (!doctor.rating) return <p className="ruled pt-4 text-mute">Nobody has rated Dr. {doctor.last} yet. Patients can after a visit.</p>;
  const { average, count } = doctor.rating;
  return <div className="ruled pt-5"><div className="flex flex-wrap items-center gap-x-12 gap-y-5"><p><span className="head block text-6xl font-semibold leading-none">{average.toFixed(1)}</span><span className="mt-2 block text-mute">of 5, from {count} {count === 1 ? 'patient' : 'patients'}</span></p>
    <ul className="grid min-w-0 flex-[1_1_240px] gap-1.5">{doctor.spread.map((many, i) => <li key={i} className="flex items-center gap-3"><span className="w-14 shrink-0">{5 - i} {i === 4 ? 'star' : 'stars'}</span><span className="h-3.5 flex-1 overflow-hidden rounded bg-line" aria-hidden="true"><span className="block h-full rounded bg-gold" style={{ width: `${(many / count) * 100}%` }} /></span><span className="w-6 text-right font-bold">{many}</span></li>)}</ul></div>
    <ul className="rows mt-6 border-t border-line">{doctor.reviews.map((review) => <li key={review.id}><Stars count={review.stars} /><p className="mt-1.5 text-lg">{review.text}</p><p className="text-mute">{review.name}, {review.month}</p></li>)}</ul>
    {!doctor.reviews.length && <p className="pt-4 text-mute">No comments yet.</p>}</div>;
}
function Page({ id }: { id: string }) {
  const now = useNow(), { data: doctor, error, reload } = useApi<Profile>(`/doctors/${id}`);
  if (!doctor || !now) return <Loading error={error} retry={reload} />;
  const hours = WEEK.map((day) => [day, doctor.hours.filter(({ dayOfWeek }) => dayOfWeek === day)] as const).filter(([, list]) => list.length);
  return (
    <div className="wrap pb-16 pt-5"><Link href="/patient/doctors" className="link gap-2"><Icon name="back" size={20} />All doctors</Link>
      <div className="mt-3 flex flex-wrap items-start gap-x-14 gap-y-10">
        <div className="min-w-0 flex-[999_1_min(100%,560px)]">
          <header className="flex flex-wrap items-center gap-x-8 gap-y-5"><Avatar person={doctor} size={148} doctor /><div className="min-w-0 flex-[1_1_280px]"><h1 className="title">Dr. {doctor.first} {doctor.last}</h1><p className="mt-2 text-xl">{doctor.specialty}{doctor.years ? `, ${doctor.years} years` : ''}</p><p className="text-mute">{[doctor.place, doctor.km !== null && `${doctor.km < 1 ? 'less than 1' : doctor.km.toFixed(1)} km from your area`].filter(Boolean).join(', ')}</p><SaveDoctor doctor={doctor} /></div></header>
          {doctor.bio && <p className="mt-6 max-w-[40em] text-[1.1875rem]">{doctor.bio}</p>}
          <dl className="mt-7 grid gap-x-8 gap-y-5 sm:grid-cols-2"><Fact name="Treats">{doctor.treats.join(', ') || 'Not listed'}</Fact><Fact name="Speaks">{doctor.languages.join(', ') || 'Not listed'}</Fact><Fact name="Visits">{doctor.offers.length > 1 ? 'Video call or chat' : doctor.offers[0] === 'video' ? 'Video call' : 'Chat'}, 30 minutes</Fact><Fact name="Fee">{feeText(doctor.fee)}</Fact></dl>
          <section className="mt-11"><h2 className="sub">Ratings</h2><Ratings doctor={doctor} /></section>
          <section className="mt-11"><h2 className="sub">Open hours</h2>{hours.length ? <dl className="ruled">{hours.map(([day, list]) => <div key={day} className="flex justify-between gap-4 border-b border-line py-3"><dt>{day}</dt><dd className="text-right font-bold">{list.map(({ startTime, endTime }) => `${timeText(startTime)} to ${timeText(endTime)}`).join(', ')}</dd></div>)}</dl> : <p className="ruled pt-4 text-mute">No hours set yet.</p>}</section>
        </div>
        <section id="book" aria-label="Book a visit" className="on panel min-w-0 flex-[1_1_370px] scroll-mt-4 p-[clamp(20px,2.5vw,32px)] lg:sticky lg:top-4"><Booking doctor={doctor} now={now} booked={reload} /></section>
      </div>
      <a href="#book" className="btn btn-pri sticky bottom-3 mt-6 flex w-full lg:hidden"><Icon name="calendar" />See times with Dr. {doctor.last}</a></div>
  );
}
export const DoctorProfile = ({ id }: { id: string }) => <Suspense fallback={<Loading />}><Page id={id} /></Suspense>;
