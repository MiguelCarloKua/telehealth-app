'use client';
import { useState } from 'react';
import { Avatar } from '@/components/people';
import { Field, Loading, Problem } from '@/components/ui';
import { api, useAction, useApi, useNow } from '@/lib/client';
import { dayKey, daysBetween, longDayText } from '@/lib/time';
import type { Applicant } from '@/lib/types';

function Row({ doctor, today, reload }: { doctor: Applicant; today: string; reload: () => void }) {
  const [open, setOpen] = useState(false), [expires, setExpires] = useState(doctor.expires ?? ''), { busy, error, run } = useAction();
  const left = doctor.expires ? daysBetween(today, doctor.expires) : null;
  return (
    <li className="!py-4"><div className="flex flex-wrap items-center gap-x-6 gap-y-3"><Avatar person={doctor} size={52} doctor /><div className="min-w-0 flex-[1_1_260px]"><h3 className="text-lg font-bold">Dr. {doctor.first} {doctor.last}</h3><p className="text-mute">{doctor.specialty}, {doctor.license}</p></div>
      <p className="flex-[1_1_220px]">{doctor.expires ? <><b>{longDayText(doctor.expires)}</b><span className="block text-mute">{left! < 0 ? 'Patients can’t find or book them' : left === 0 ? 'Today is the last day' : `${left} ${left === 1 ? 'day' : 'days'} left`}{doctor.visitsAhead > 0 && `. ${doctor.visitsAhead} upcoming ${doctor.visitsAhead === 1 ? 'visit' : 'visits'}`}</span></> : <b>No date saved</b>}</p>
      <button type="button" className="btn btn-sec" aria-expanded={open} onClick={() => setOpen(!open)}>{doctor.expires ? 'Change date' : 'Add date'}</button></div>
      {open && <form className="soft mt-4 flex max-w-2xl flex-wrap items-end gap-3 p-5" onSubmit={(event) => { event.preventDefault(); run(async () => { await api(`/admin/doctors/${doctor.id}`, 'PATCH', { action: 'expiry', expires }); setOpen(false); reload(); }); }}><div className="flex-[1_1_220px]"><Field label="Valid until" hint="Check it on the PRC website first.">{(id) => <input id={id} type="date" required min={today} className="field" value={expires} onChange={(e) => setExpires(e.target.value)} />}</Field></div><button className="btn btn-pri" disabled={busy}>Save date</button><div className="w-full"><Problem>{error}</Problem></div></form>}
    </li>
  );
}
export function Licenses() {
  const now = useNow(), { data, error, reload } = useApi<Applicant[]>('/admin/doctors', 60_000);
  if (!data || !now) return <Loading error={error} retry={reload} />;
  const today = dayKey(now), approved = data.filter(({ approval }) => approval === 'approved'), days = (doctor: Applicant) => (doctor.expires ? daysBetween(today, doctor.expires) : null);
  const by = (test: (left: number | null) => boolean) => approved.filter((doctor) => test(days(doctor))).sort((a, b) => (a.expires ?? '').localeCompare(b.expires ?? ''));
  const groups: [string, string, Applicant[]][] = [
    ['Run out', 'Hidden from patients until you save a new date.', by((left) => left !== null && left < 0)], ['Runs out in 30 days', 'They and you get a reminder.', by((left) => left !== null && left >= 0 && left <= 30)],
    ['No date saved', 'We can’t warn anyone about these. Look up the date and add it.', by((left) => left === null)], ['Valid', '', by((left) => left !== null && left > 30)],
  ];
  return (
    <div className="wrap pb-16 pt-9"><h1 className="title">Licenses</h1><p className="mt-3 max-w-[46em] text-mute">Doctors you approved, and how long their license is valid. Look dates up on the <a href="https://www.prc.gov.ph" target="_blank" rel="noreferrer" className="font-bold text-link underline">PRC website</a>.</p>
      {approved.length ? groups.filter(([, , list]) => list.length).map(([title, about, list]) => <section key={title} className="mt-9"><h2 className="sub">{title}</h2>{about && <p className="text-mute">{about}</p>}<ul className="rows ruled">{list.map((doctor) => <Row key={`${doctor.id}${doctor.expires}`} doctor={doctor} today={today} reload={reload} />)}</ul></section>) : <p className="ruled !mt-8 pt-4 text-mute">No approved doctors yet.</p>}
    </div>
  );
}
