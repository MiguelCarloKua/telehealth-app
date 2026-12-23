'use client';
import Link from 'next/link';
import { Pair } from '@/components/people';
import { Loading } from '@/components/ui';
import { Chat, VideoCall, VisitBar } from '@/components/VisitRoom';
import { useApi, useNow } from '@/lib/client';
import { timeText } from '@/lib/time';
import type { Visit } from '@/lib/types';
import { minutesUntil, visitState } from '@/lib/visits';
import type { VisitDetail } from './VisitSummary';

function Waiting({ visit, now }: { visit: Visit; now: Date }) {
  const state = visitState(visit, now), last = visit.doctor.last, mins = minutesUntil(visit, now);
  const [title, text, link, href] = state === 'finished' ? ['Your visit is finished', `Dr. ${last}’s notes go to your records.`, 'Open summary', `/patient/records/${visit.id}`]
    : state === 'cancelled' ? ['This visit was cancelled', 'You can book another time whenever you like.', 'Find a doctor', '/patient/doctors']
    : state === 'missed' ? ['This visit didn’t happen', `Dr. ${last} didn’t start it before it was due to end.`, 'Book a new time', `/patient/doctors?doctor=${visit.doctor.id}&reason=${encodeURIComponent(visit.reason)}`]
    : state === 'upcoming' ? [`Opens 10 minutes before ${timeText(visit.startTime)}`, 'Come back then. This page opens the waiting room by itself.', 'Go to home', '/patient/dashboard']
    : [`Waiting for Dr. ${last}`, mins > 0 ? `Your visit starts in ${mins} ${mins === 1 ? 'minute' : 'minutes'}. You join from this page as soon as the doctor starts.` : 'You join from this page as soon as the doctor starts. Keep it open.', '', ''];
  return <section className="on panel grid justify-items-center gap-6 px-6 py-[clamp(40px,8vw,96px)] text-center"><Pair patient={visit.patient} doctor={visit.doctor} size={110} joined={state === 'waiting'} /><div role="status"><h2 className="text-[clamp(32px,5vw,56px)]">{title}</h2><p className="mx-auto mt-3 max-w-xl text-xl text-soft">{text}</p></div>{link && <Link href={href} className="btn btn-go">{link}</Link>}</section>;
}
export function PatientVisit({ id }: { id: string }) {
  const now = useNow();
  const { data, error, reload } = useApi<VisitDetail>(`/appointments/${id}`, 4_000);
  if (!data || !now) return <Loading error={error} retry={reload} />;
  const { visit } = data, live = visitState(visit, now) === 'live';
  return <><VisitBar visit={visit} back={['Home', '/patient/dashboard']} title={`Visit with Dr. ${visit.doctor.last}`} />
    <div className="wrap grid max-w-4xl gap-7 pb-12 pt-6 [&>*]:min-w-0">{!live && <Waiting visit={visit} now={now} />}{live && visit.room && <VideoCall room={visit.room} />}{live && <Chat visitId={id} open closedText="" />}</div></>;
}
