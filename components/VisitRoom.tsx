'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { api, useAction, useApi } from '@/lib/client';
import { clock, dayText, timeText } from '@/lib/time';
import type { ChatMessage, Visit } from '@/lib/types';
import { Icon } from './icons';
import { Problem } from './ui';

export const VisitBar = ({ visit, back, title }: { visit: Visit; back: [string, string]; title: string }) => (
  <header className="on bg-navy text-white"><div className="wrap flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3"><Link href={back[1]} className="-ml-3 inline-flex min-h-11 items-center gap-2.5 rounded-xl px-3 font-semibold hover:bg-[#1d3a7d]"><Icon name="back" />{back[0]}</Link><h1 className="text-[25px]">{title}</h1><p className="text-soft">{dayText(visit.date)}, {timeText(visit.startTime)} to {timeText(visit.endTime)}</p></div></header>
);
export function VideoCall({ room }: { room: string }) {
  return (
    <section aria-label="Video call"><iframe title="Video call" src={room} allow="camera; microphone; fullscreen; display-capture; autoplay" referrerPolicy="no-referrer" className="aspect-[16/9.5] w-full rounded-[28px] bg-wash" />
      <p className="mt-3 text-base text-mute">Call not working here? <a href={room} target="_blank" rel="noopener noreferrer" className="font-bold text-link underline">Open it in a new tab</a>.</p></section>
  );
}
export function Chat({ visitId, open, closedText }: { visitId: string; open: boolean; closedText: string }) {
  const { data, error: failed, reload } = useApi<ChatMessage[]>(`/consultations/${visitId}/messages`, open ? 3_000 : 0);
  const [draft, setDraft] = useState('');
  const { busy, error, run } = useAction();
  const list = useRef<HTMLOListElement>(null);
  const count = data?.length ?? 0;
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [count]);
  return (
    <section aria-label="Chat"><h2 className="sub">Chat</h2><div className="ruled pt-4">
      <ol ref={list} aria-live="polite" className="grid max-h-[46vh] gap-2.5 overflow-auto">{data?.map((message) => <li key={message.id} className={`flex ${message.mine ? 'justify-end' : ''}`}><div className={`max-w-[78%] px-4 py-2.5 ${message.mine ? 'rounded-[18px_18px_5px_18px] bg-blue text-white' : 'rounded-[18px_18px_18px_5px] bg-wash'}`}><p className="whitespace-pre-line">{message.text}</p><p className={`text-[15px] ${message.mine ? 'text-soft' : 'text-mute'}`}>{message.mine ? 'You' : message.name}, {timeText(clock(message.sent))}</p></div></li>)}</ol>
      {!count && <p className="text-mute">{open ? 'No messages yet.' : closedText}</p>}
      {open && <form className="mt-4 flex gap-2" onSubmit={(event) => { event.preventDefault(); if (draft.trim()) run(async () => { await api(`/consultations/${visitId}/messages`, 'POST', { message: draft }); setDraft(''); await reload(); }); }}><input aria-label="Write a message" placeholder="Write a message" maxLength={2000} className="field" value={draft} onChange={(e) => setDraft(e.target.value)} /><button className="btn btn-pri !w-[52px] shrink-0 !px-0" aria-label="Send" disabled={busy || !draft.trim()}><Icon name="send" /></button></form>}
      <div className="mt-2"><Problem>{error || failed}</Problem></div></div></section>
  );
}
