'use client';
import { useState } from 'react';
import { api, useAction, useApi } from '@/lib/client';
import type { Slot } from '@/lib/slots';
import { dayNumber, dayText, monthName, shortWeekday, timeText } from '@/lib/time';
import { Icon } from './icons';
import { Problem } from './ui';

const PAGE = 5;
/** Asks to be told when someone gives up a time on a full day. */
function WaitForDay({ doctorId, date, person }: { doctorId: string; date: string; person: string | null }) {
  const [done, setDone] = useState(false), { busy, error, run } = useAction();
  if (done) return <p role="status" className="mt-4"><b>We’ll tell you if a time opens on {dayText(date)}.</b> You can stop waiting under Visits.</p>;
  return <div className="mt-4"><p>{dayText(date)} is full. Times open again when someone cancels.</p><div className="mt-3"><Problem light>{error}</Problem></div><button type="button" className="btn btn-sec mt-1" disabled={busy} onClick={() => run(async () => { await api('/waitlist', 'POST', { doctorId, date, for: person ?? undefined }); setDone(true); })}><Icon name="bell" size={20} />Tell me if a time opens</button></div>;
}
/** Days across the top, then only the times that are free. With `wait`, a full day can be waited for. */
export function SlotPicker({ doctorId, visitId, value, onChange, day, wait }: { doctorId: string; visitId?: string; value: Slot | null; onChange: (slot: Slot | null) => void; day?: string | null; wait?: { person: string | null } }) {
  const { data: days, error, reload } = useApi<{ date: string; times: string[]; full: boolean }[]>(`/doctors/${doctorId}/slots${visitId ? `?visit=${visitId}` : ''}`, 30_000);
  const [moved, setMoved] = useState<number | null>(null);
  const [opened, setOpened] = useState<string | null>(day ?? null);
  if (!days) return error ? <div><p role="alert" className="font-bold">{error}</p><button type="button" className="btn btn-sec mt-3" onClick={reload}>Try again</button></div> : <p role="status">Finding free times…</p>;
  const first = days.findIndex((item) => item.times.length || (wait && item.full));
  if (first < 0) return <p>No free times in the next four weeks.</p>;
  const date = days.some((item) => item.date === opened) ? opened! : value?.date ?? days[first].date;
  const start = Math.min(moved ?? Math.max(0, days.findIndex((item) => item.date === date)), days.length - PAGE);
  const shown = days.slice(start, start + PAGE);
  const open = days.find((item) => item.date === date), times = open?.times ?? [];
  const months = [...new Set(shown.map((item) => monthName(item.date)))].join(' and ');
  const turn = (label: string, to: number, icon: React.ReactNode, off: boolean) => <button type="button" className="icon-btn disabled:opacity-35" aria-label={label} disabled={off} onClick={() => setMoved(to)}>{icon}</button>;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between"><p className="font-bold">Day in {months}</p><div className="flex">
        {turn('Earlier days', Math.max(0, start - PAGE), <Icon name="back" />, start === 0)}{turn('Later days', start + PAGE, <span className="rotate-180"><Icon name="back" /></span>, start + PAGE >= days.length)}
      </div></div>
      <div className="grid grid-cols-5 gap-2">{shown.map((item) => (
        <button key={item.date} type="button" className="pick !min-h-[84px] !px-0.5" disabled={!item.times.length && !(wait && item.full)} aria-pressed={item.date === date} onClick={() => { setOpened(item.date); setMoved(start); onChange(item.times.length ? { date: item.date, startTime: item.times[0] } : null); }}>
          <span className="block text-[0.9375rem] font-semibold">{shortWeekday(item.date)}</span><span className="block text-[1.3125rem]">{dayNumber(item.date)}</span><span className="block text-sm font-semibold">{item.times.length ? `${item.times.length} free` : item.full ? 'Full' : 'None'}</span>
        </button>))}</div>
      {!times.length ? wait && open?.full ? <WaitForDay key={`${date}${wait.person}`} doctorId={doctorId} date={date} person={wait.person} /> : <p className="mt-4">No free times on {dayText(date)}.</p> : <><p className="mb-2 mt-4 font-bold">Time, 30 minutes</p>
        <div className="grid max-h-64 grid-cols-3 gap-2 overflow-auto p-0.5">{times.map((time) => <button key={time} type="button" className="pick" aria-pressed={value?.date === date && value.startTime === time} onClick={() => onChange({ date, startTime: time })}>{timeText(time)}</button>)}</div></>}
      {value && !days.find((item) => item.date === value.date)?.times.includes(value.startTime) && <div className="mt-3"><Problem light>Someone just took {timeText(value.startTime)}. Pick another time.</Problem></div>}
    </div>
  );
}
