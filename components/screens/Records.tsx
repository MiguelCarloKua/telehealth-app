'use client';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { Avatar } from '@/components/people';
import { NoteBody, PrescriptionBody } from '@/components/RecordParts';
import { RecordTabs, useWho } from '@/components/RecordTabs';
import { Field, Loading } from '@/components/ui';
import { kindText } from '@/components/VisitPanel';
import { useApi, useNow } from '@/lib/client';
import { dayText } from '@/lib/time';
import type { Note, Prescription, Visit } from '@/lib/types';
import { visitState } from '@/lib/visits';

function List() {
  const now = useNow(), { who, query } = useWho(), [search, setSearch] = useState('');
  const visits = useApi<Visit[]>('/appointments'), records = useApi<{ notes: Note[]; prescriptions: Prescription[] }>(`/records${query}`);
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const has = (...parts: (string | undefined)[]) => { const all = parts.join(' ').toLowerCase(); return words.every((word) => all.includes(word)); };
  const noteText = (note?: Note) => note && `${note.complaint} ${note.findings} ${note.diagnosis} ${note.advice}`, doctorText = (doctor: Visit['doctor']) => `dr. ${doctor.first} ${doctor.last} ${doctor.specialty}`;
  const body = () => {
    if (!now || !visits.data || !records.data) return <Loading error={visits.error || records.error} retry={() => { visits.reload(); records.reload(); }} />;
    const { notes, prescriptions } = records.data, noteOf = (visit: Visit) => notes.find(({ visitId }) => visitId === visit.id);
    const past = visits.data.filter((visit) => (who ? visit.patient.id === who : visit.own) && visitState(visit, now) === 'finished').reverse();
    const shown = past.filter((visit) => has(visit.reason, doctorText(visit.doctor), dayText(visit.date, now), noteText(noteOf(visit))));
    const loose = notes.filter((note) => !note.visitId && has(noteText(note), doctorText(note.doctor), dayText(note.written, now)));
    const written = prescriptions.filter((prescription) => has(...prescription.medicines.map(({ name, dosage, instructions }) => `${name} ${dosage} ${instructions}`), doctorText(prescription.doctor), dayText(prescription.issued, now)));
    return <>
      <div className="mt-6 max-w-xl"><Field label="Search">{(id) => <input id={id} type="search" className="field" placeholder="Diagnosis, medicine or doctor" value={search} onChange={(e) => setSearch(e.target.value)} />}</Field></div>
      <div className="mt-8 flex flex-wrap items-start gap-x-14 gap-y-10">
        <section className="min-w-0 flex-[999_1_min(100%,520px)]"><h2 className="sub">Visits</h2><ul className="ruled">{shown.map((visit) => { const note = noteOf(visit); return (
          <li key={visit.id}><Link href={`/patient/records/${visit.id}`} className="group flex items-center gap-4 border-b border-line py-4"><Avatar person={visit.doctor} size={60} doctor /><span className="min-w-0 flex-1"><span className="head block text-[1.375rem] font-semibold group-hover:underline">{note?.diagnosis ?? visit.reason}</span><span className="block text-mute">Dr. {visit.doctor.first} {visit.doctor.last}, {dayText(visit.date, now)}. {kindText(visit)}{note ? '' : '. Notes not in yet'}</span></span><span className="font-bold text-link underline">Open</span></Link></li>); })}</ul>{!shown.length && <p className="pt-4 text-mute">{past.length ? `No visit mentions “${search}”.` : 'Each finished visit keeps its notes, prescription and follow-up here.'}</p>}
          {loose.map((note) => <div key={note.id} className="mt-9"><h2 className="sub">Note from Dr. {note.doctor.first} {note.doctor.last}, {dayText(note.written, now)}</h2><NoteBody note={note} /></div>)}</section>
        <section className="min-w-0 flex-[1_1_340px]"><h2 className="sub">Prescriptions</h2>{written.length ? <div className="grid gap-7">{written.map((prescription) => <div key={prescription.id}><PrescriptionBody prescription={prescription} by /><Link href={`/patient/print/prescription/${prescription.id}`} className="link">Print or save as PDF</Link></div>)}</div> : <p className="ruled pt-4 text-mute">{prescriptions.length ? `None mention “${search}”.` : 'None yet.'}</p>}</section>
      </div></>;
  };
  return <div className="wrap pb-16 pt-9"><RecordTabs title="records" on="" />{body()}</div>;
}
export const Records = () => <Suspense fallback={<Loading />}><List /></Suspense>;
