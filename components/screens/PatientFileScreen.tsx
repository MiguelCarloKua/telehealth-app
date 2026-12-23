'use client';
import { useState } from 'react';
import { Avatar } from '@/components/people';
import { PatientFacts } from '@/components/PatientFacts';
import { NoteBody, PrescriptionBody } from '@/components/RecordParts';
import { MedicineFields, newDraft, SummaryFields } from '@/components/SummaryForm';
import { Loading, Problem } from '@/components/ui';
import { kindText } from '@/components/VisitPanel';
import { api, useAction, useApi, useNow } from '@/lib/client';
import { dayKey, dayText, daysBetween, timeText } from '@/lib/time';
import type { PatientFile } from '@/lib/types';
import { visitState } from '@/lib/visits';

const WORDS = { upcoming: 'Coming up', waiting: 'Coming up', live: 'Happening now', finished: 'Finished', missed: 'Didn’t happen', cancelled: 'Cancelled' };
export function PatientFileScreen({ id }: { id: string }) {
  const now = useNow();
  const { data: file, error, reload } = useApi<PatientFile>(`/patients/${id}`);
  const [adding, setAdding] = useState<'note' | 'prescription' | null>(null), [draft, setDraft] = useState(newDraft());
  const { busy, error: failed, setError, run } = useAction();
  if (!file || !now) return <Loading error={error} retry={reload} />;
  const today = dayKey(now), age = file.birthday ? Math.floor(daysBetween(file.birthday, today) / 365.2425) : null;
  const open = (what: typeof adding) => () => { setAdding(what); setError(''); setDraft(what === 'prescription' ? { ...newDraft(), medicines: [{ name: '', dosage: '', frequency: 'Once a day', duration: '', instructions: '' }] } : newDraft()); };
  const save = (event: React.FormEvent) => { event.preventDefault(); run(async () => { await api(adding === 'note' ? '/clinical-notes' : '/prescriptions', 'POST', adding === 'note' ? { patientId: id, summary: draft.summary } : { patientId: id, medicines: draft.medicines }); setAdding(null); await reload(); }); };
  return (
    <div className="wrap pb-16 pt-9"><section className="on panel flex flex-wrap items-center gap-x-10 gap-y-6 p-[clamp(24px,4vw,44px)]"><Avatar person={file} size={120} /><div className="min-w-0 flex-[1_1_300px]"><h1 className="title">{file.first} {file.last}</h1><p className="mt-2 text-lg text-soft">{[age !== null && `${age} years old`, file.gender, file.phone, file.email].filter(Boolean).join(', ')}</p></div><dl className="grid flex-[1_1_380px] grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3"><PatientFacts file={file} today={today} light /></dl></section>
      <div className="mt-6 flex flex-wrap gap-3"><button type="button" className="btn btn-pri" onClick={open('note')}>Add a note</button><button type="button" className="btn btn-sec" onClick={open('prescription')}>Add a prescription</button></div>
      {adding && <form onSubmit={save} className="soft mt-6 grid max-w-3xl gap-4 p-[clamp(20px,2.5vw,30px)]"><h2 className="sub">{adding === 'note' ? 'New note' : 'New prescription'}</h2><p className="text-mute">{file.first} can read this in their records.</p>{adding === 'note' ? <SummaryFields draft={draft} onChange={setDraft} /> : <MedicineFields medicines={draft.medicines} onChange={(medicines) => setDraft({ ...draft, medicines })} />}<Problem>{failed}</Problem><div className="flex flex-wrap gap-3"><button className="btn btn-pri" disabled={busy}>Save</button><button type="button" className="btn btn-sec" onClick={() => setAdding(null)}>Cancel</button></div></form>}
      <div className="mt-10 flex flex-wrap items-start gap-x-14 gap-y-10"><section className="grid min-w-0 flex-[999_1_min(100%,520px)] gap-9">{file.notes.length ? file.notes.map((note) => <div key={note.id}><h2 className="sub">{dayText(note.written, now)}, Dr. {note.doctor.last}</h2><NoteBody note={note} /></div>) : <div><h2 className="sub">Notes</h2><p className="ruled pt-4 text-mute">None yet.</p></div>}</section>
        <div className="grid min-w-0 flex-[1_1_340px] gap-9"><section><h2 className="sub">Visits with you</h2><ul className="ruled">{file.visits.slice().reverse().map((visit) => <li key={visit.id} className="border-b border-line py-3"><p className="font-bold">{dayText(visit.date, now)}, {timeText(visit.startTime)}</p><p className="text-mute">{kindText(visit)}. {visit.reason}. {WORDS[visitState(visit, now)]}</p></li>)}</ul></section><section><h2 className="sub">Prescriptions</h2>{file.prescriptions.length ? <div className="grid gap-7">{file.prescriptions.map((prescription) => <PrescriptionBody key={prescription.id} prescription={prescription} by />)}</div> : <p className="ruled pt-4 text-mute">None yet.</p>}</section></div></div></div>
  );
}
