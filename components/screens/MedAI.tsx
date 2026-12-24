'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { Avatar } from '@/components/people';
import { PersonPicker, usePeople } from '@/components/PersonPicker';
import { Loading, Problem } from '@/components/ui';
import { api, useAction, useApi, useNow } from '@/lib/client';
import { dayText, relativeDay, timeText } from '@/lib/time';
import type { AiMessage, DoctorCard, Me, Visit } from '@/lib/types';

const EMERGENCY = process.env.NEXT_PUBLIC_EMERGENCY_NUMBER || '911', CRISIS_LINE = process.env.NEXT_PUBLIC_CRISIS_NUMBER || '1553';
const LIMITS = 'MedAI suggests who to see. It can’t diagnose. What you type, and the patient’s allergies, conditions, BMI and blood type, go to an outside AI service without your name.';
const listed = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

function Urgent({ message, again, latest }: { message: AiMessage; again: () => void; latest: boolean }) {
  const crisis = message.kind === 'crisis', number = crisis ? CRISIS_LINE : EMERGENCY;
  return (
    <div className="grid gap-3"><section role={latest ? 'alert' : undefined} className="on rounded-3xl bg-[#a3123a] p-6 text-white">
      <h2 className="text-[clamp(1.875rem,5vw,2.5rem)]">{crisis ? 'Talk to someone now' : 'Get urgent care now'}</h2><p className="mb-4 mt-3 text-lg">{message.content}</p>
      <a href={`tel:${number}`} className="grid min-h-14 place-items-center rounded-2xl bg-white p-3 text-xl font-bold text-[#a3123a]">Call {number}{crisis ? ', the NCMH crisis line' : ''}</a>
      <p className="mt-3.5">{crisis ? <>If you’re in danger right now, call <a href={`tel:${EMERGENCY}`} className="font-bold underline">{EMERGENCY}</a> or go to the nearest emergency room. If you can, have someone stay with you.</> : 'Or go to the nearest emergency room. If you can, have someone stay with you.'}</p>
    </section>{latest && !crisis && <><p className="text-mute">MedAI won’t suggest a doctor to book for this.</p><button type="button" className="btn btn-sec" onClick={again}>Those aren’t my symptoms</button></>}</div>
  );
}

function Match({ message, reason, now, who, dark = false }: { message: AiMessage; reason: string; now: Date; who: string | null; dark?: boolean }) {
  const doctor = message.doctor!;
  const [visit, setVisit] = useState<Visit | null>(null);
  const { busy, error, run } = useAction();
  const next = doctor.next;
  const why = [message.matched.length ? `Treats ${listed(message.matched)}` : null, doctor.km !== null ? `${doctor.km < 1 ? 'Less than 1' : doctor.km.toFixed(1)} km from your area${doctor.place ? `, in ${doctor.place}` : ''}` : doctor.place, next ? `Free ${relativeDay(next.date, now).replace(/^T/, 't')} at ${timeText(next.startTime)}` : null].filter(Boolean);
  const pick = `/patient/doctors?doctor=${doctor.id}&reason=${encodeURIComponent(reason.slice(0, 500))}${who ? `&for=${who}` : ''}`;
  return (
    <section className={`rounded-[28px] bg-card p-6 text-ink ${dark ? 'pop' : 'border-3 border-link'}`} aria-label="Suggested doctor">
      {visit ? <><span className="grid h-14 w-14 place-items-center rounded-2xl bg-gold text-navy"><Icon name="check" size={32} /></span><p className="mt-4 font-semibold text-mute" role="status">Booked</p><h2 className="mt-1 text-4xl">{relativeDay(visit.date, now)} at {timeText(visit.startTime)}</h2><p className="mb-5 mt-3">{visit.type === 'video' ? 'Video call' : 'Chat'} with Dr. {doctor.last}, who will see what you wrote.</p><Link href="/patient/dashboard" className="btn btn-pri w-full">See it on your home page</Link></> : <>
        <div className="flex items-center gap-4">{!dark && <Avatar person={doctor} size={72} doctor />}<div><p className="font-semibold text-mute">{message.offline ? 'Closest match' : 'MedAI suggests'}</p><h2 className="text-[1.6875rem]">Dr. {doctor.first} {doctor.last}</h2><p className="mt-1">{doctor.specialty}{doctor.years ? `, ${doctor.years} years` : ''}</p></div></div>
        <ul className="my-5 grid gap-2.5">{why.map((line) => <li key={line} className="flex gap-2.5"><span className="mt-0.5 text-link"><Icon name="check" /></span>{line}</li>)}</ul>
        <div className="grid gap-2"><Problem>{error}</Problem>
          {next && <button type="button" className="btn btn-go" disabled={busy} onClick={() => run(async () => setVisit(await api<Visit>('/appointments', 'POST', { doctorId: doctor.id, ...next, type: doctor.offers[0], reason: reason.slice(0, 500), for: who ?? undefined })))}>{busy ? 'Booking…' : `Book ${dayText(next.date, now)}, ${timeText(next.startTime)}`}</button>}
          <Link href={pick} className="btn btn-sec !border-edge !text-link hover:!bg-wash">{next ? 'Pick another time' : 'See other doctors'}</Link></div></>}
    </section>
  );
}

/** Lines run from what you typed to the doctors around you, and one turns gold. */
function Matching({ doctors, chosen, thinking }: { doctors: DoctorCard[]; chosen: DoctorCard | null; thinking: boolean }) {
  const near = doctors.filter(({ next }) => next).slice(0, 5);
  const shown = chosen && !near.some(({ id }) => id === chosen.id) ? [...near.slice(0, 4), chosen] : near;
  if (!shown.length) return null;
  const y = (i: number) => ((i + 0.5) * 500) / shown.length;
  const wire = (i: number) => `M0 250 C 55 250, 45 ${y(i)}, 100 ${y(i)}`;
  return (
    <div aria-hidden="true" className="hidden min-w-0 flex-1 lg:flex">
      <div className="relative min-w-20 flex-1"><svg viewBox="0 0 100 500" preserveAspectRatio="none" className={`absolute inset-0 h-full w-full overflow-visible ${thinking ? 'thinking' : ''}`}>{shown.map((doctor, i) => <path key={doctor.id} d={wire(i)} fill="none" stroke="#5c79bc" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}
        {chosen && <path className="wire" d={wire(shown.findIndex(({ id }) => id === chosen.id))} fill="none" stroke="#ffbe2e" strokeWidth="11" vectorEffect="non-scaling-stroke" />}</svg></div>
      <ul className="flex w-[290px] shrink-0 flex-col">{shown.map((doctor) => <li key={doctor.id} className={`flex flex-1 items-center gap-3.5 transition-opacity duration-500 ${chosen && chosen.id !== doctor.id ? 'opacity-30' : ''}`}><Avatar person={doctor} size={78} doctor /><span className="min-w-0 leading-snug"><b className="block">Dr. {doctor.last}</b><span className="block text-base text-[#c9d7f6]">{doctor.specialty}{doctor.km !== null && `, ${doctor.km} km`}</span></span></li>)}</ul>
    </div>
  );
}

function Assistant() {
  const now = useNow();
  const first = useSearchParams().get('q') ?? '';
  const me = useApi<Me>('/me'), people = usePeople(), [who, setWho] = useState<string | null>(null);
  const doctors = useApi<{ area: string | null; doctors: DoctorCard[] }>('/doctors');
  const chats = useApi<{ id: string; title: string; updated: string }[]>('/ai/conversations');
  const [chat, setChat] = useState<{ id: string | null; messages: AiMessage[]; opened: boolean }>({ id: null, messages: [], opened: false });
  const [draft, setDraft] = useState(first);
  const [removing, setRemoving] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  const end = useRef<HTMLDivElement>(null), asked = useRef(false);

  const send = (message: string, notUrgent = false) => {
    const words = message.trim();
    if (!words) return;
    setChat((old) => ({ ...old, messages: notUrgent ? old.messages : [...old.messages, { role: 'user', content: words, kind: 'text', doctor: null, matched: [], offline: false }] })); setDraft('');
    run(async () => {
      try {
        const answer = await api<{ id: string; message: AiMessage }>('/ai/recommend', 'POST', { message: words, conversationId: chat.id ?? undefined, notUrgent, for: who ?? undefined });
        setChat((old) => ({ ...old, id: answer.id, messages: [...old.messages, answer.message] })); chats.reload();
      } catch (failure) { if (!notUrgent) { setChat((old) => ({ ...old, messages: old.messages.slice(0, -1) })); setDraft(words); } throw failure; }
    });
  };
  // A question typed on the home page is asked straight away, once.
  const ask = useRef(send);
  useEffect(() => { ask.current = send; });
  useEffect(() => {
    if (!first || asked.current) return;
    asked.current = true;
    window.history.replaceState(null, '', '/patient/ai'); // so a refresh does not ask again
    ask.current(first);
  }, [first]);
  useEffect(() => { if (chat.messages.length > 2) end.current?.scrollIntoView({ block: 'nearest' }); }, [chat.messages.length]);

  if (!now || !me.data || !doctors.data) return <Loading error={me.error || doctors.error} retry={() => { me.reload(); doctors.reload(); }} />;
  const [question, answer] = chat.messages, other = people.find(({ id }, i) => i > 0 && id === who);
  const simple = !chat.opened && chat.messages.length <= 2 && (!answer || answer.kind === 'match');
  const lastSaid = (upTo: number) => chat.messages.slice(0, upTo).findLast(({ role }) => role === 'user')?.content ?? '';
  const fresh = () => setChat({ id: null, messages: [], opened: false });
  const box = (label: string, big = false) => (
    <form onSubmit={(event) => { event.preventDefault(); send(draft); }} className={big ? '' : 'flex gap-2'}>
      {big ? <><label htmlFor="say" className="block text-base font-semibold text-mute">Your symptoms</label><textarea id="say" rows={2} maxLength={1000} className="mb-2 mt-1 block w-full resize-none bg-transparent text-[1.3125rem] font-semibold leading-snug text-ink" placeholder="Persistent headache and slight fever" value={busy ? question?.content ?? '' : draft} readOnly={busy} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(draft); } }} />
        <button className="btn btn-go w-full" disabled={busy || !draft.trim()}>{busy ? 'Finding who treats this…' : 'Ask MedAI'}</button></>
        : <><input aria-label={label} className="field" maxLength={1000} placeholder={label} value={draft} onChange={(e) => setDraft(e.target.value)} /><button className="btn btn-pri !w-[52px] shrink-0 !px-0" aria-label="Send" disabled={busy || !draft.trim()}><Icon name="send" /></button></>}
    </form>
  );
  return (
    <div className="wrap pb-16 pt-9">
      {simple ? (
        <section className="on panel overflow-hidden p-[clamp(22px,3.5vw,44px)]"><div className="flex flex-col gap-8 lg:min-h-[560px] lg:flex-row lg:items-stretch lg:gap-0">
          <div className="relative z-10 my-auto lg:w-[330px] lg:shrink-0"><Avatar person={other ?? me.data} size={96} /><h1 className="my-4 text-[clamp(2.125rem,3.4vw,2.625rem)]">{other ? `What does ${other.first} feel?` : `What do you feel, ${me.data.first}?`}</h1>
            {!question && people.length > 1 && <div className="mb-4"><PersonPicker people={people} value={who} onChange={(id) => setWho(id === people[0].id ? null : id)} /></div>}
            <div className="rounded-[20px] bg-card p-[18px] text-ink">{answer ? <><p className="text-base font-semibold text-mute">Your symptoms</p><p className="mb-3 mt-1 text-[1.3125rem] font-semibold leading-snug">{question.content}</p><button type="button" className="btn btn-sec w-full !border-edge !text-link hover:!bg-wash" onClick={fresh}>Start over</button></> : box('', true)}</div>
            <div className="mt-3"><Problem light>{error}</Problem></div></div>
          <Matching doctors={doctors.data.doctors} chosen={answer?.doctor ?? null} thinking={busy} />
          {answer?.doctor && <div className="my-auto lg:ml-6 lg:w-[340px] lg:shrink-0"><Match key={answer.doctor.id} message={answer} reason={question.content} now={now} who={who} dark /></div>}
        </div>{answer && <p className="mt-6 max-w-3xl text-lg text-soft" role="status">{answer.content}</p>}</section>
      ) : (
        <div className="mx-auto max-w-2xl"><div className="mb-5 flex items-center justify-between gap-4"><h1 className="title">MedAI</h1><button type="button" className="btn btn-sec" onClick={fresh}><Icon name="plus" />New chat</button></div>
          <ol className="grid gap-4">{chat.messages.map((message, i) => <li key={i} className={message.role === 'user' ? 'flex items-end justify-end gap-2' : 'grid gap-4'}>
            {message.role === 'user' ? <><p className="max-w-[80%] rounded-[20px_20px_5px_20px] bg-gold px-4 py-3 font-semibold text-navy">{message.content}</p><Avatar person={other ?? me.data!} size={40} /></>
              : message.kind === 'urgent' || message.kind === 'crisis' ? <Urgent message={message} latest={i === chat.messages.length - 1} again={() => send(lastSaid(i), true)} />
              : <><p className="mr-auto max-w-[85%] whitespace-pre-line rounded-[20px_20px_20px_5px] bg-wash px-4 py-3">{message.content}</p>{message.doctor && <Match message={message} reason={lastSaid(i)} now={now} who={who} />}</>}
          </li>)}{busy && <li role="status" className="thinking text-mute">MedAI is reading…</li>}</ol>
          <div className="mt-4"><Problem>{error}</Problem></div><div ref={end} />
        </div>
      )}
      <div className={simple ? 'mt-5' : 'mx-auto mt-6 max-w-2xl'}>{(answer || chat.opened) && <div className="mb-3 max-w-2xl">{box('Tell MedAI more')}</div>}
        <p className="max-w-3xl text-base text-mute">{LIMITS}{!doctors.data.area && <> <Link href="/patient/doctors" className="font-bold text-link underline">Choose your area</Link> to see who is close.</>}</p></div>
      {!!chats.data?.length && <section className={`mt-12 max-w-2xl ${simple ? '' : 'mx-auto'}`}><h2 className="sub">Past chats</h2><ul className="ruled">{chats.data.map((item) => <li key={item.id} className="flex flex-wrap items-center gap-2 border-b border-line py-1.5">
        <button type="button" className="min-h-12 min-w-0 flex-1 text-left hover:underline" onClick={() => run(async () => { const found = await api<{ id: string; for: string | null; messages: AiMessage[] }>(`/ai/conversations/${item.id}`); setWho(found.for); setChat({ id: found.id, messages: found.messages, opened: true }); window.scrollTo(0, 0); })}><span className="block truncate font-bold">{item.title}</span></button>
        {removing === item.id ? <><button type="button" className="btn btn-bad" onClick={() => run(async () => { await api(`/ai/conversations/${item.id}`, 'DELETE'); if (chat.id === item.id) fresh(); setRemoving(null); await chats.reload(); })}>Delete for good</button><button type="button" className="btn btn-sec" onClick={() => setRemoving(null)}>Keep</button></> : <button type="button" className="min-h-11 px-2 font-bold text-link underline" aria-label={`Delete chat: ${item.title}`} onClick={() => setRemoving(item.id)}>Delete</button>}
      </li>)}</ul></section>}
    </div>
  );
}
export const MedAI = () => <Suspense fallback={<Loading />}><Assistant /></Suspense>;
