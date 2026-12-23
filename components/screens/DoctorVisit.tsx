'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { Avatar } from '@/components/people';
import { PatientFacts } from '@/components/PatientFacts';
import { NoteBody, PrescriptionBody } from '@/components/RecordParts';
import { MedicineFields, newDraft, SummaryFields, type Draft } from '@/components/SummaryForm';
import { Loading, Problem } from '@/components/ui';
import { Chat, VideoCall, VisitBar } from '@/components/VisitRoom';
import { kindText, whenText } from '@/components/VisitPanel';
import { api, useAction, useApi, useNow } from '@/lib/client';
import { dayKey } from '@/lib/time';
import type { PatientFile } from '@/lib/types';
import { minutesUntil, visitState } from '@/lib/visits';
import type { VisitDetail } from './VisitSummary';

export function DoctorVisit({ id }: { id: string }) {
  const now = useNow();
  const { data, error, reload } = useApi<VisitDetail>(`/appointments/${id}`, 5_000);
  const file = useApi<PatientFile>(data && data.visit.status !== 'cancelled' ? `/patients/${data.visit.patient.id}` : null);
  const [typed, setDraft] = useState<Draft | null>(null);
  const [ending, setEnding] = useState(false);
  const { busy, error: failed, run } = useAction();
  const unsaved = typed !== null && !data?.note;
  useEffect(() => { if (!unsaved) return; const warn = (event: BeforeUnloadEvent) => event.preventDefault(); window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn); }, [unsaved]);
  if (!data || !now) return <Loading error={error} retry={reload} />;
  const { visit, note, prescriptions } = data, state = visitState(visit, now), first = visit.patient.first;
  const draft = typed ?? newDraft(visit.reason);
  const act = (body: object) => run(async () => { await api(`/appointments/${id}`, 'PATCH', body); setEnding(false); await reload(); file.reload(); });
  const live = state === 'live', writing = !note && (live || state === 'finished');
  return (
    <><VisitBar visit={visit} back={['Your day', '/doctor/dashboard']} title={`Visit with ${first} ${visit.patient.last}`} />
      <div className="wrap flex flex-wrap items-start gap-x-8 gap-y-7 pb-12 pt-6">
        <div className="grid min-w-0 flex-[999_1_min(100%,560px)] gap-6 [&>*]:min-w-0">
          {live && visit.room && <VideoCall room={visit.room} />}
          {!live && <section className="on panel flex flex-wrap items-center gap-7 p-[clamp(24px,4vw,44px)]"><Avatar person={visit.patient} size={110} /><div className="min-w-0 flex-1"><p className="font-semibold text-gold">{state === 'finished' ? 'Visit finished' : state === 'missed' ? 'The time for this visit passed' : state === 'cancelled' ? 'Visit cancelled' : state === 'waiting' ? (minutesUntil(visit, now) > 0 ? `Starts in ${minutesUntil(visit, now)} min` : 'It’s time') : whenText(visit, now)}</p><h2 className="mt-1 text-[clamp(30px,4vw,46px)]">{first} {visit.patient.last}</h2><p className="mt-2 text-lg text-soft">{visit.reason}. {kindText(visit)}.</p>{state === 'waiting' && <button type="button" className="btn btn-go mt-5" disabled={busy} onClick={() => act({ action: 'start' })}><Icon name={visit.type === 'video' ? 'video' : 'chat'} />Start visit</button>}{state === 'upcoming' && <p className="mt-3">You can start 10 minutes before.</p>}</div></section>}
          {visit.note && <p className="soft p-5"><b>{first} wants you to know:</b> {visit.note}</p>}
          {file.data ? <dl className="grid gap-x-6 gap-y-3.5 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]"><PatientFacts file={file.data} today={dayKey(now)} /></dl> : <Problem>{file.error}</Problem>}
          {file.data && <Link href={`/doctor/patients/${visit.patient.id}/records`} target="_blank" className="font-bold text-link underline">Open {first}’s full file</Link>}
          {state !== 'cancelled' && state !== 'missed' && <Chat visitId={id} open={live} closedText="You can chat once the visit starts." />}
        </div>
        {writing && <form className="soft grid min-w-0 flex-[1_1_400px] gap-4 p-[clamp(20px,2.5vw,30px)]" onSubmit={(event) => { event.preventDefault(); act({ action: live ? 'finish' : 'summary', ...draft }); }}>
          <h2 className="sub">Visit summary</h2><SummaryFields draft={draft} onChange={setDraft} /><MedicineFields medicines={draft.medicines} onChange={(medicines) => setDraft({ ...draft, medicines })} /><Problem>{failed}</Problem>
          <button className="btn btn-pri" disabled={busy}>{live ? 'End visit and send summary' : 'Send summary'}</button>
          {live && (ending ? <div className="grid gap-2.5"><p>End the visit now? You can write the summary later from your home page. {typed && 'What you typed here is not kept.'}</p><button type="button" className="btn btn-sec" disabled={busy} onClick={() => { setDraft(null); act({ action: 'finish' }); }}>Yes, end without a summary</button></div> : <button type="button" className="min-h-11 font-bold text-link underline" onClick={() => setEnding(true)}>End without a summary</button>)}
        </form>}
        {!writing && failed && <Problem>{failed}</Problem>}
        {note && <section className="min-w-0 flex-[1_1_400px]"><h2 className="sub">What you wrote</h2><NoteBody note={note} />{prescriptions.map((prescription) => <div key={prescription.id} className="mt-8"><h2 className="sub">Prescription</h2><PrescriptionBody prescription={prescription} /></div>)}</section>}
      </div></>
  );
}
