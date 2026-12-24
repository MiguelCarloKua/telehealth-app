'use client';
import { useState } from 'react';
import { Icon } from '@/components/icons';
import { Avatar } from '@/components/people';
import { PatientFacts } from '@/components/PatientFacts';
import { NoteBody, PrescriptionBody } from '@/components/RecordParts';
import { MedicineFields, NEW, newDraft, SummaryFields } from '@/components/SummaryForm';
import { Field, Loading, Problem } from '@/components/ui';
import { kindText } from '@/components/VisitPanel';
import { api, useAction, useApi, useNow } from '@/lib/client';
import { sizeText } from '@/lib/files';
import { clock, dayKey, dayText, daysBetween, timeText } from '@/lib/time';
import type { DoctorCard, PatientFile, ReferralItem } from '@/lib/types';
import { visitState } from '@/lib/visits';
import { Thumb } from './Documents';

const WORDS = { upcoming: 'Coming up', waiting: 'Coming up', live: 'Happening now', finished: 'Finished', missed: 'Didn’t happen', cancelled: 'Cancelled' };
/** Only this doctor reads it. */
function PrivateNote({ id }: { id: string }) {
  const { data, error: failed, reload } = useApi<{ text: string; saved: string | null }>(`/patients/${id}/private-note`);
  const [typed, setTyped] = useState<string | null>(null), [saved, setSaved] = useState<string | null>(null), { busy, error, run } = useAction();
  const at = saved ?? data?.saved, now = useNow();
  return (
    <form className="soft p-6" onSubmit={(event) => { event.preventDefault(); run(async () => { const answer = await api<{ saved: string | null }>(`/patients/${id}/private-note`, 'PUT', { text: typed ?? data?.text ?? '' }); setSaved(answer.saved); setTyped(null); await reload(); }); }}>
      <h2 className="sub flex items-center gap-2.5"><Icon name="lock" />Your private note</h2>{data ? <><label htmlFor="private" className="mb-3 mt-1.5 block text-mute">Only you can read this. It’s not in the patient’s records.</label>
        <textarea id="private" rows={4} maxLength={4000} className="field" value={typed ?? data.text} onChange={(e) => setTyped(e.target.value)} />
        <div className="mt-3 flex flex-wrap items-center gap-4"><button className="btn btn-sec" disabled={busy || typed === null || typed === data.text}>Save note</button><span role="status" className="text-mute">{at && now && typed === null ? `Saved ${dayText(dayKey(at), now)}, ${timeText(clock(at))}` : ''}</span></div></> : <p className="mt-3 text-mute">{failed || 'Loading…'}</p>}<Problem>{error}</Problem>
    </form>
  );
}
function Refer({ file, close, sent }: { file: PatientFile; close: () => void; sent: () => void }) {
  const { data } = useApi<{ doctors: DoctorCard[] }>('/doctors'), me = useApi<{ id: string }>('/me'), [doctorId, setDoctor] = useState(''), [reason, setReason] = useState('');
  const { busy, error, run } = useAction(), others = (data?.doctors ?? []).filter(({ id }) => id !== me.data?.id).sort((a, b) => a.specialty.localeCompare(b.specialty) || a.last.localeCompare(b.last));
  return (
    <form className="soft mt-6 grid max-w-3xl gap-4 p-[clamp(20px,2.5vw,30px)]" onSubmit={(event) => { event.preventDefault(); run(async () => { await api('/referrals', 'POST', { patientId: file.id, doctorId, reason }); sent(); }); }}>
      <h2 className="sub">Refer {file.first} to another doctor</h2><p className="text-mute">{file.first} sees your suggestion and decides. The other doctor learns who it is, and why, only when a visit is booked.</p>
      <Field label="Doctor">{(id) => <select id={id} required className="field" value={doctorId} onChange={(e) => setDoctor(e.target.value)}><option value="" disabled>Choose a doctor</option>{others.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.specialty}: Dr. {doctor.first} {doctor.last}{doctor.place ? `, ${doctor.place}` : ''}</option>)}</select>}</Field>
      <Field label="Why" hint={`${file.first} reads this too.`}>{(id) => <textarea id={id} rows={3} required maxLength={500} className="field" value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
      <Problem>{error}</Problem><div className="flex flex-wrap gap-3"><button className="btn btn-pri" disabled={busy}>Send referral</button><button type="button" className="btn btn-sec" onClick={close}>Cancel</button></div>
    </form>
  );
}
export function PatientFileScreen({ id }: { id: string }) {
  const now = useNow();
  const { data: file, error, reload } = useApi<PatientFile>(`/patients/${id}`), referrals = useApi<ReferralItem[]>('/referrals');
  const [adding, setAdding] = useState<'note' | 'prescription' | 'referral' | null>(null), [draft, setDraft] = useState(newDraft()), [done, setDone] = useState('');
  const { busy, error: failed, setError, run } = useAction();
  if (!file || !now) return <Loading error={error} retry={reload} />;
  const today = dayKey(now), age = file.birthday ? Math.floor(daysBetween(file.birthday, today) / 365.2425) : null, sent = referrals.data?.filter(({ patient }) => patient.id === id) ?? [];
  const open = (what: typeof adding) => () => { setAdding(what); setError(''); setDone(''); setDraft({ ...newDraft(), medicines: what === 'prescription' ? [NEW] : [] }); };
  const save = (event: React.FormEvent) => { event.preventDefault(); run(async () => { await api(adding === 'note' ? '/clinical-notes' : '/prescriptions', 'POST', adding === 'note' ? { patientId: id, summary: draft.summary } : { patientId: id, medicines: draft.medicines, allergyChecked: draft.allergyChecked }); setAdding(null); setDone(adding === 'note' ? 'Note saved.' : 'Prescription saved.'); await reload(); }); };
  return (
    <div className="wrap pb-16 pt-9"><section className="on panel flex flex-wrap items-center gap-x-10 gap-y-6 p-[clamp(24px,4vw,44px)]"><Avatar person={file} size={120} /><div className="min-w-0 flex-[1_1_300px]"><h1 className="title">{file.first} {file.last}</h1><p className="mt-2 text-lg text-soft">{[age !== null && `${age} years old`, file.gender, file.contact, file.phone, file.email].filter(Boolean).join(', ')}</p></div><dl className="grid flex-[1_1_380px] grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3"><PatientFacts file={file} light /></dl></section>
      {file.referredBy && <p className="soft mt-5 p-5"><b>Referred by {file.referredBy.doctor}.</b> “{file.referredBy.reason}”</p>}
      <div className="mt-6 flex flex-wrap items-center gap-3"><button type="button" className="btn btn-pri" onClick={open('note')}>Add a note</button><button type="button" className="btn btn-sec" onClick={open('prescription')}>Add a prescription</button><button type="button" className="btn btn-sec" onClick={open('referral')}>Refer to a doctor</button><span role="status" className="font-bold">{done}</span></div>
      {adding === 'referral' && <Refer file={file} close={() => setAdding(null)} sent={() => { setAdding(null); setDone('Referral sent.'); referrals.reload(); }} />}
      {(adding === 'note' || adding === 'prescription') && <form onSubmit={save} className="soft mt-6 grid max-w-3xl gap-4 p-[clamp(20px,2.5vw,30px)]"><h2 className="sub">{adding === 'note' ? 'New note' : 'New prescription'}</h2><p className="text-mute">{file.first} can read this in their records.</p>{adding === 'note' ? <SummaryFields draft={draft} onChange={setDraft} /> : <MedicineFields draft={draft} onChange={setDraft} allergies={file.allergies} />}<Problem>{failed}</Problem><div className="flex flex-wrap gap-3"><button className="btn btn-pri" disabled={busy}>Save</button><button type="button" className="btn btn-sec" onClick={() => setAdding(null)}>Cancel</button></div></form>}
      {file.partial && <p className="mt-7 flex max-w-[46em] gap-2.5"><Icon name="lock" /><span>{file.first} keeps other doctors’ notes private. You see what you wrote, and the medicines they take now. Ask if you need more.</span></p>}
      <div className="mt-10 flex flex-wrap items-start gap-x-14 gap-y-10"><section className="grid min-w-0 flex-[999_1_min(100%,520px)] gap-9">{file.notes.length ? file.notes.map((note) => <div key={note.id}><h2 className="sub">{dayText(note.written, now)}, Dr. {note.doctor.last}</h2><NoteBody note={note} /></div>) : <div><h2 className="sub">Notes</h2><p className="ruled pt-4 text-mute">None yet.</p></div>}</section>
        <div className="grid min-w-0 flex-[1_1_340px] gap-9"><PrivateNote id={id} />
          <section><h2 className="sub">Documents shared with you</h2>{file.documents.length ? <ul className="rows ruled">{file.documents.map((item) => <li key={item.id}><a href={`/api/documents/${item.id}`} target="_blank" rel="noopener" className="group flex items-center gap-4"><Thumb file={item} size={56} /><span className="min-w-0"><b className="block group-hover:underline">{item.name}</b><span className="block text-base text-mute">{dayText(dayKey(item.added), now)}, {sizeText(item.size)}</span></span></a></li>)}</ul> : <p className="ruled pt-4 text-mute">None. {file.first} chooses which ones you can open.</p>}</section>
          <section><h2 className="sub">Visits with you</h2><ul className="ruled">{file.visits.slice().reverse().map((visit) => <li key={visit.id} className="border-b border-line py-3"><p className="font-bold">{dayText(visit.date, now)}, {timeText(visit.startTime)}</p><p className="text-mute">{kindText(visit)}. {visit.reason}. {WORDS[visitState(visit, now)]}</p></li>)}</ul></section>
          {sent.length > 0 && <section><h2 className="sub">Your referrals</h2><ul className="rows ruled">{sent.map((item) => <li key={item.id}><b>Dr. {item.to.first} {item.to.last}</b>, {item.to.specialty}<span className="block text-mute">{dayText(item.sent, now)}. {REFERRAL[item.status]}</span></li>)}</ul></section>}
          <section><h2 className="sub">Prescriptions</h2>{file.prescriptions.length ? <div className="grid gap-7">{file.prescriptions.map((prescription) => <PrescriptionBody key={prescription.id} prescription={prescription} by />)}</div> : <p className="ruled pt-4 text-mute">None yet.</p>}</section></div></div></div>
  );
}
export const REFERRAL: Record<ReferralItem['status'], string> = { sent: 'Not booked yet', booked: 'Visit booked', dismissed: 'The patient chose not to' };
