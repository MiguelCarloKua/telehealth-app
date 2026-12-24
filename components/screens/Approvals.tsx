'use client';
import { useState } from 'react';
import { Avatar } from '@/components/people';
import { Fact, Field, Loading, Problem } from '@/components/ui';
import { api, useAction, useApi } from '@/lib/client';
import { longDayText } from '@/lib/time';
import type { Applicant } from '@/lib/types';

function Reason({ doctor, action, close, done }: { doctor: Applicant; action: 'decline' | 'remove'; close: () => void; done: () => void }) {
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();
  const removing = action === 'remove', visits = doctor.visitsAhead;
  return (
    <form className="soft mt-4 grid max-w-2xl gap-4 p-5" onSubmit={(event) => { event.preventDefault(); run(async () => { await api(`/admin/doctors/${doctor.id}`, 'PATCH', { action, note }); done(); }); }}>
      {removing && <p><b>Dr. {doctor.last} loses access to patients right away.</b> {visits > 0 && `${visits} upcoming ${visits === 1 ? 'visit is' : 'visits are'} cancelled, and those patients are told.`}</p>}
      <Field label="Why?" hint={`Dr. ${doctor.last} will see this.`}>{(id) => <textarea id={id} rows={2} required maxLength={300} className="field" value={note} onChange={(event) => setNote(event.target.value)} />}</Field>
      <Problem>{error}</Problem>
      <div className="flex flex-wrap gap-3"><button className="btn btn-bad" disabled={busy}>{removing ? 'Remove approval' : 'Don’t approve'}</button><button type="button" className="btn btn-sec" onClick={close}>Go back</button></div>
    </form>
  );
}
function Waiting({ doctor, reload }: { doctor: Applicant; reload: () => void }) {
  const [asking, setAsking] = useState(false);
  const { busy, error, run } = useAction();
  const { first, last, specialty, license, expires } = doctor;
  const approve = () => run(async () => { try { await api(`/admin/doctors/${doctor.id}`, 'PATCH', { action: 'approve', seen: { first, last, specialty, license, expires } }); } finally { reload(); } });
  return (
    <li className="border-b border-line py-6">
      <div className="flex flex-wrap items-center gap-x-10 gap-y-5"><Avatar person={doctor} size={84} doctor />
        <div className="min-w-0 flex-[999_1_min(100%,420px)]"><h3 className="head text-2xl">Dr. {first} {last}</h3>
          <dl className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-2 xl:grid-cols-3"><Fact name="License number"><span className="select-all">{license}</span></Fact><Fact name="Specialty">{specialty}</Fact><Fact name="Contact"><span className="block">{doctor.email}</span><span className="block font-normal">{doctor.phone}</span></Fact><Fact name="License valid until">{expires ? longDayText(expires) : 'Not given'}</Fact><Fact name="Signed up">{longDayText(doctor.joined)}</Fact></dl></div>
        {!asking && <div className="flex flex-wrap gap-3"><button type="button" className="btn btn-pri" disabled={busy} onClick={approve}>Approve</button><button type="button" className="btn btn-sec" onClick={() => setAsking(true)}>Don’t approve</button></div>}
      </div>
      {asking && <Reason doctor={doctor} action="decline" close={() => setAsking(false)} done={reload} />}<div className="mt-2"><Problem>{error}</Problem></div>
    </li>
  );
}
function Decided({ doctor, reload }: { doctor: Applicant; reload: () => void }) {
  const [asking, setAsking] = useState(false);
  const approved = doctor.approval === 'approved';
  return (
    <li className="border-b border-line py-4"><div className="flex flex-wrap items-center gap-x-6 gap-y-3"><Avatar person={doctor} size={52} doctor />
      <div className="min-w-0 flex-[1_1_260px]"><p className="text-lg font-bold">Dr. {doctor.first} {doctor.last}</p><p className="text-mute">{doctor.specialty}{doctor.license && `, ${doctor.license}`}</p>{approved && !doctor.hasHours && <p>No hours set, so patients can’t book.</p>}{!approved && doctor.note && <p>“{doctor.note}”</p>}{doctor.decided && <p className="text-base text-mute">{approved ? 'Approved' : 'Declined'} {longDayText(doctor.decided.on)} by {doctor.decided.by}</p>}</div>
      {approved && !asking && <button type="button" className="btn btn-sec" onClick={() => setAsking(true)}>Remove approval</button>}</div>
      {asking && <Reason doctor={doctor} action="remove" close={() => setAsking(false)} done={reload} />}
    </li>
  );
}
export function Approvals() {
  const { data, error, reload } = useApi<Applicant[]>('/admin/doctors', 20_000);
  if (!data) return <Loading error={error} retry={reload} />;
  const group = (approval: Applicant['approval']) => data.filter((doctor) => doctor.approval === approval);
  const waiting = group('waiting'), approved = group('approved'), declined = group('declined');
  return (
    <div className="wrap pb-16 pt-9"><h1 className="title">Doctors</h1>
      <section className="mt-8"><h2 className="sub">Waiting for you</h2>
        {waiting.length ? <><p className="mt-2 max-w-[46em]">Look up each license on the <a href="https://www.prc.gov.ph" target="_blank" rel="noreferrer" className="font-bold text-link underline">PRC website</a> under Verification of License. Approve only if the name, profession, status and date match.</p><ul className="ruled">{waiting.map((doctor) => <Waiting key={`${doctor.id}${doctor.license}${doctor.expires}`} doctor={doctor} reload={reload} />)}</ul></> : <p className="ruled pt-4 text-mute">Nobody is waiting. New doctors show up here.</p>}</section>
      <section className="mt-12"><h2 className="sub">Approved</h2><ul className="ruled">{approved.map((doctor) => <Decided key={doctor.id} doctor={doctor} reload={reload} />)}</ul>{!approved.length && <p className="pt-4 text-mute">No doctors yet, so patients have nobody to book.</p>}</section>
      {declined.length > 0 && <section className="mt-12"><h2 className="sub">Not approved</h2><ul className="ruled">{declined.map((doctor) => <Decided key={doctor.id} doctor={doctor} reload={reload} />)}</ul></section>}
    </div>
  );
}
