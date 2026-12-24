'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AllergyCheck } from '@/components/AllergyCheck';
import { Avatar } from '@/components/people';
import { Field, Loading, Problem } from '@/components/ui';
import { api, useAction, useApi, useNow } from '@/lib/client';
import { allergyMatches } from '@/lib/medicines';
import { dayText } from '@/lib/time';
import type { ReferralItem, RefillItem } from '@/lib/types';
import { REFERRAL } from './PatientFileScreen';

function Refill({ item, now, reload }: { item: RefillItem; now: Date; reload: () => void }) {
  const [mode, setMode] = useState<'approve' | 'decline' | null>(null), [duration, setDuration] = useState(item.medicine.duration), [answer, setAnswer] = useState(''), [checked, setChecked] = useState(false);
  const { busy, error, run } = useAction(), { medicine, patient } = item, risky = allergyMatches(medicine.name, item.allergies).length > 0;
  const send = (event: React.FormEvent) => { event.preventDefault(); run(async () => { await api(`/refills/${item.id}`, 'PATCH', mode === 'approve' ? { action: mode, duration, allergyChecked: checked } : { action: mode, answer }); reload(); }); };
  return (
    <li className="border-b border-line py-6"><div className="flex flex-wrap items-center gap-x-8 gap-y-4"><Avatar person={patient} size={76} /><div className="min-w-0 flex-[1_1_300px]"><h3 className="head text-2xl">{medicine.name}, {medicine.dosage}</h3><p>{patient.first} {patient.last} asked {dayText(item.asked, now)}. {medicine.frequency}, {medicine.duration}</p>{item.note && <p>“{item.note}”</p>}<Link href={`/doctor/patients/${patient.id}/records`} className="link">Open {patient.first}’s file</Link></div>
      {!mode && <div className="flex flex-wrap gap-3"><button type="button" className="btn btn-pri" onClick={() => setMode('approve')}>Refill</button><button type="button" className="btn btn-sec" onClick={() => setMode('decline')}>Decline</button></div>}</div>
      {mode && <form className="soft mt-4 grid max-w-2xl gap-4 p-5" onSubmit={send}>
        {mode === 'approve' ? <><p>This writes a new prescription: {medicine.name}, {medicine.dosage}, {medicine.frequency.toLowerCase()}. The old one ends today.</p><div className="max-w-xs"><Field label="For how long">{(id) => <input id={id} required maxLength={120} className="field" value={duration} onChange={(e) => setDuration(e.target.value)} />}</Field></div><AllergyCheck names={[medicine.name]} allergies={item.allergies} checked={checked} onChange={setChecked} /></>
          : <Field label="Why?" hint={`${patient.first} reads this. Say what to do next, like booking a visit.`}>{(id) => <textarea id={id} rows={2} required maxLength={300} className="field" value={answer} onChange={(e) => setAnswer(e.target.value)} />}</Field>}
        <Problem>{error}</Problem><div className="flex flex-wrap gap-3"><button className="btn btn-pri" disabled={busy || (mode === 'approve' && risky && !checked)}>{mode === 'approve' ? 'Write the prescription' : 'Send answer'}</button><button type="button" className="btn btn-sec" onClick={() => setMode(null)}>Go back</button></div></form>}
    </li>
  );
}
export function Requests() {
  const now = useNow(), refills = useApi<RefillItem[]>('/refills', 20_000), referrals = useApi<ReferralItem[]>('/referrals');
  if (!now || !refills.data || !referrals.data) return <Loading error={refills.error || referrals.error} retry={() => { refills.reload(); referrals.reload(); }} />;
  const waiting = refills.data.filter(({ status }) => status === 'waiting').reverse(), answered = refills.data.filter(({ status }) => status !== 'waiting');
  return (
    <div className="wrap pb-16 pt-9"><h1 className="title">Requests</h1>
      <section className="mt-8"><h2 className="sub">Refills to answer</h2>{waiting.length ? <ul className="ruled">{waiting.map((item) => <Refill key={item.id} item={item} now={now} reload={refills.reload} />)}</ul> : <p className="ruled pt-4 text-mute">Nothing to answer. When a patient asks for more of a medicine you prescribed, it shows up here.</p>}</section>
      <div className="mt-12 grid gap-x-16 gap-y-12 lg:grid-cols-2 [&>*]:min-w-0">
        <section><h2 className="sub">Your referrals</h2>{referrals.data.length ? <ul className="rows ruled">{referrals.data.map((item) => <li key={item.id} className="flex items-center gap-4"><Avatar person={item.to} size={52} doctor /><p className="min-w-0"><b>{item.patient.first} {item.patient.last}</b> to Dr. {item.to.first} {item.to.last}, {item.to.specialty}<span className="block text-mute">{dayText(item.sent, now)}. {REFERRAL[item.status]}</span></p></li>)}</ul> : <p className="ruled pt-4 text-mute">None yet. Refer someone from their file.</p>}</section>
        <section><h2 className="sub">Answered refills</h2>{answered.length ? <ul className="rows ruled">{answered.map((item) => <li key={item.id}><b>{item.medicine.name}, {item.medicine.dosage}</b> for {item.patient.first} {item.patient.last}<span className="block text-mute">{item.status === 'approved' ? 'Refilled' : `Declined: “${item.answer}”`}</span></li>)}</ul> : <p className="ruled pt-4 text-mute">None yet.</p>}</section></div>
    </div>
  );
}
