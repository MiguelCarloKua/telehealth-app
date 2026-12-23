'use client';
import Link from 'next/link';
import { Avatar } from '@/components/people';
import { NoteBody, PrescriptionBody } from '@/components/RecordParts';
import { Loading } from '@/components/ui';
import { kindText } from '@/components/VisitPanel';
import { useApi, useNow } from '@/lib/client';
import { dayText } from '@/lib/time';
import type { Note, Prescription, Visit } from '@/lib/types';
import { visitState } from '@/lib/visits';

export function Records() {
  const now = useNow();
  const visits = useApi<Visit[]>('/appointments'), records = useApi<{ notes: Note[]; prescriptions: Prescription[] }>('/records');
  if (!now || !visits.data || !records.data) return <Loading error={visits.error || records.error} retry={() => { visits.reload(); records.reload(); }} />;
  const past = visits.data.filter((visit) => visitState(visit, now) === 'finished').reverse();
  const { notes, prescriptions } = records.data, loose = notes.filter((note) => !note.visitId);
  return (
    <div className="wrap pb-16 pt-9"><h1 className="title">Your records</h1>
      <div className="mt-8 flex flex-wrap items-start gap-x-14 gap-y-10">
        <section className="min-w-0 flex-[999_1_min(100%,520px)]"><h2 className="sub">Visits</h2><ul className="ruled">{past.map((visit) => { const note = notes.find(({ visitId }) => visitId === visit.id); return (
          <li key={visit.id}><Link href={`/patient/records/${visit.id}`} className="group flex items-center gap-4 border-b border-line py-4"><Avatar person={visit.doctor} size={60} doctor /><span className="min-w-0 flex-1"><span className="head block text-[22px] font-semibold group-hover:underline">{note?.diagnosis ?? visit.reason}</span><span className="block text-mute">Dr. {visit.doctor.first} {visit.doctor.last}, {dayText(visit.date, now)}. {kindText(visit)}{note ? '' : '. Notes not in yet'}</span></span><span className="font-bold text-link underline">Open</span></Link></li>); })}</ul>{!past.length && <p className="pt-4 text-mute">Each finished visit keeps its notes, prescription and follow-up here.</p>}
          {loose.map((note) => <div key={note.id} className="mt-9"><h2 className="sub">Note from Dr. {note.doctor.first} {note.doctor.last}, {dayText(note.written, now)}</h2><NoteBody note={note} /></div>)}</section>
        <section className="min-w-0 flex-[1_1_340px]"><h2 className="sub">Prescriptions</h2>{prescriptions.length ? <div className="grid gap-7">{prescriptions.map((prescription) => <PrescriptionBody key={prescription.id} prescription={prescription} by />)}</div> : <p className="ruled pt-4 text-mute">None yet.</p>}</section>
      </div></div>
  );
}
