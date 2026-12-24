'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Avatar } from '@/components/people';
import { Loading, Problem } from '@/components/ui';
import { canUndo, VisitPanel } from '@/components/VisitPanel';
import { api, useAction, useApi, useNow } from '@/lib/client';
import { at, dayKey, dayText, greeting, longDayText } from '@/lib/time';
import type { CurrentMedicine, Me, ReferralItem, Visit } from '@/lib/types';
import { bmi, visitState } from '@/lib/visits';
import { Doses } from './Medicines';

const start = (visit: Visit) => at(visit.date, visit.startTime).getTime();
/** The visit to lead with: one in progress first, then one just cancelled (so it can be undone), then the soonest. */
export function leadVisit(visits: Visit[], now: Date) {
  const open = visits.filter((visit) => ['live', 'waiting', 'upcoming'].includes(visitState(visit, now))).sort((a, b) => start(a) - start(b));
  return open.find((visit) => visitState(visit, now) === 'live') ?? visits.find((visit) => canUndo(visit, now) && start(visit) > now.getTime()) ?? open[0] ?? null;
}
const Section = ({ title, children }: { title: string; children: React.ReactNode }) => <section><h2 className="sub">{title}</h2><div className="ruled pt-4">{children}</div></section>;

function Medicines({ items, reload }: { items: CurrentMedicine[]; reload: () => Promise<void> }) {
  if (!items.length) return <p className="text-mute">No medicines right now. Prescriptions from your visits show up here.</p>;
  return <><ul className="grid gap-6">{items.map((item) => (
    <li key={item.id}><p className="text-xl font-bold">{item.name}, {item.dosage}</p><p className="mb-3 text-mute">{item.frequency}{item.course ? `. Day ${item.course.day} of ${item.course.total}` : ''}</p><Doses item={item} reload={reload} /></li>))}</ul><Link href="/patient/records/medicines" className="link mt-3">All medicines and refills</Link></>;
}
function Suggested({ item, now, reload }: { item: ReferralItem; now: Date; reload: () => void }) {
  const { busy, error, run } = useAction(), other = item.patient.id;
  return <section className="soft flex flex-wrap items-center gap-x-8 gap-y-5 p-[clamp(22px,3vw,36px)]"><Avatar person={item.to} size={84} doctor /><div className="min-w-0 flex-[1_1_300px]"><h2 className="sub">Dr. {item.from.last} suggests Dr. {item.to.first} {item.to.last}</h2><p className="mt-1.5">{item.to.specialty}. “{item.reason}”</p><p className="text-mute">For {item.patient.first}, {dayText(item.sent, now)}. Dr. {item.to.last} only sees this if you book.</p><Problem>{error}</Problem></div>
    <div className="flex flex-wrap gap-3"><Link href={`/patient/doctors?${new URLSearchParams({ doctor: item.to.id, for: other, reason: `Referred by Dr. ${item.from.last}: ${item.reason}`.slice(0, 500) })}`} className="btn btn-pri">See times</Link><button type="button" className="btn btn-sec" disabled={busy} onClick={() => run(async () => { await api(`/referrals/${item.id}`, 'DELETE'); reload(); })}>Not now</button></div></section>;
}

export function PatientHome() {
  const now = useNow();
  const router = useRouter();
  const me = useApi<Me>('/me');
  const visits = useApi<Visit[]>('/appointments', 10_000);
  const medicines = useApi<CurrentMedicine[]>('/medicines'), referrals = useApi<ReferralItem[]>('/referrals');
  const [feeling, setFeeling] = useState('');
  const error = me.error || visits.error || medicines.error;
  if (!now || !me.data || !visits.data || !medicines.data) return <Loading error={error} retry={() => { me.reload(); visits.reload(); medicines.reload(); }} />;
  const lead = leadVisit(visits.data, now), today = dayKey(now), you = me.data;
  const past = visits.data.filter((visit) => visitState(visit, now) === 'finished' && visit.own).at(-1);
  const basics: [string, string | null][] = [['Height', you.height ? `${you.height} cm` : null], ['Weight', you.weight ? `${you.weight} kg` : null], ['BMI', bmi(you.height, you.weight)], ['Blood type', you.bloodType], ['Allergies', you.allergies.join(', ') || 'None listed']];
  return (
    <div className="wrap grid gap-8 pb-16 pt-9 [&>*]:min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6"><p className="head sub">{greeting(now)}, {you.first}</p><p className="text-mute">{longDayText(today)}</p></div>
      {lead ? <VisitPanel key={lead.id} visit={lead} now={now} changed={visits.reload} /> : (
        <section className="on panel p-[clamp(26px,4.5vw,60px)]"><p className="mb-2.5 font-semibold text-gold">Your next visit</p><h1 className="text-[clamp(2.5rem,6vw,4.875rem)] leading-none tracking-[-.015em]">No visit planned</h1><p className="mt-5 text-xl text-soft">Pick a doctor near you, or tell MedAI what you feel.</p><Link href="/patient/doctors" className="btn btn-go mt-6">Find a doctor</Link></section>
      )}
      {!you.onboarded && <p className="soft flex flex-wrap items-center justify-between gap-4 p-6"><span><b>Add your health basics.</b> Your doctor sees your allergies and conditions before you talk.</span><Link href="/patient/onboarding" className="btn btn-sec">Add them</Link></p>}
      {referrals.data?.filter(({ status }) => status === 'sent').map((item) => <Suggested key={item.id} item={item} now={now} reload={referrals.reload} />)}
      <section className="soft flex flex-wrap items-center gap-x-12 gap-y-5 p-[clamp(22px,3vw,36px)]">
        <div className="flex-[1_1_260px]"><h2 className="sub">{lead ? 'Something else bothering you?' : 'Not sure who to see?'}</h2><p className="mt-1.5 text-mute">Tell MedAI what you feel. It finds a doctor who treats it.</p></div>
        <form className="min-w-0 flex-[2_1_min(100%,320px)]" onSubmit={(event) => { event.preventDefault(); router.push(`/patient/ai${feeling.trim() ? `?q=${encodeURIComponent(feeling.trim())}` : ''}`); }}>
          <label htmlFor="feeling" className="label">What do you feel?</label><div className="flex flex-wrap gap-2.5"><input id="feeling" className="field !w-auto flex-[1_1_220px]" maxLength={1000} placeholder="Sore throat since Sunday" value={feeling} onChange={(e) => setFeeling(e.target.value)} /><button className="btn btn-pri">Ask MedAI</button></div><p className="mt-2.5 text-base text-mute">MedAI suggests who to see. It can’t diagnose.</p>
        </form>
      </section>
      <div className="grid gap-x-[clamp(28px,5vw,64px)] gap-y-9 pt-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))]">
        <Section title="Medicines"><Medicines items={medicines.data.filter(({ running }) => running)} reload={medicines.reload} /></Section>
        <Section title="Last visit">{past ? <>
          <div className="flex items-center gap-3.5"><Avatar person={past.doctor} size={60} doctor /><div><p className="text-xl font-bold leading-tight">Dr. {past.doctor.first} {past.doctor.last}</p><p className="text-mute">{past.doctor.specialty}, {dayText(past.date, now)}</p></div></div>
          <p className="my-3.5">{past.reason}. {past.hasSummary ? 'The doctor’s notes are in.' : 'The doctor hasn’t added notes yet.'}</p><Link href={`/patient/records/${past.id}`} className="btn btn-sec">Open summary</Link>
        </> : <p className="text-mute">Your finished visits show up here.</p>}</Section>
        <section><h2 className="sub">Health basics</h2><dl className="ruled">{basics.map(([name, value]) => <div key={name} className="flex justify-between gap-4 border-b border-line py-3"><dt className="text-mute">{name}</dt><dd className="text-right font-bold">{value ?? 'Not added'}</dd></div>)}</dl><Link href="/patient/settings/health" className="mt-2 inline-flex min-h-11 items-center font-bold text-link underline">Change</Link></section>
      </div>
    </div>
  );
}
