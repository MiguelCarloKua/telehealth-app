'use client';
import { useState } from 'react';
import { useApi } from '@/lib/client';
import type { Slot } from '@/lib/slots';
import { dayNumber, monthName, shortWeekday, timeText } from '@/lib/time';
import { Icon } from './icons';
import { Problem } from './ui';

const PAGE = 5;
/** Days across the top, then only the times that are free. `light` is for use on the dark panel. */
export function SlotPicker({ doctorId, visitId, value, onChange }: { doctorId: string; visitId?: string; value: Slot | null; onChange: (slot: Slot) => void }) {
  const { data: days, error, reload } = useApi<{ date: string; times: string[] }[]>(`/doctors/${doctorId}/slots${visitId ? `?visit=${visitId}` : ''}`, 30_000);
  const [moved, setMoved] = useState<number | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  if (!days) return error ? <div><p role="alert" className="font-bold">{error}</p><button type="button" className="btn btn-sec mt-3" onClick={reload}>Try again</button></div> : <p role="status">Finding free times…</p>;
  const first = days.findIndex((day) => day.times.length);
  if (first < 0) return <p>No free times in the next four weeks.</p>;
  const date = opened ?? value?.date ?? days[first].date;
  const start = Math.min(moved ?? Math.max(0, days.findIndex((day) => day.date === date)), days.length - PAGE);
  const shown = days.slice(start, start + PAGE);
  const times = days.find((day) => day.date === date)?.times ?? [];
  const months = [...new Set(shown.map((day) => monthName(day.date)))].join(' and ');
  const turn = (label: string, to: number, icon: React.ReactNode, off: boolean) => <button type="button" className="icon-btn disabled:opacity-35" aria-label={label} disabled={off} onClick={() => setMoved(to)}>{icon}</button>;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between"><p className="font-bold">Day in {months}</p><div className="flex">
        {turn('Earlier days', Math.max(0, start - PAGE), <Icon name="back" />, start === 0)}{turn('Later days', start + PAGE, <span className="rotate-180"><Icon name="back" /></span>, start + PAGE >= days.length)}
      </div></div>
      <div className="grid grid-cols-5 gap-2">{shown.map((day) => (
        <button key={day.date} type="button" className="pick !min-h-[84px] !px-0.5" disabled={!day.times.length} aria-pressed={day.date === date} onClick={() => { setOpened(day.date); setMoved(start); onChange({ date: day.date, startTime: day.times[0] }); }}>
          <span className="block text-[15px] font-semibold">{shortWeekday(day.date)}</span><span className="block text-[21px]">{dayNumber(day.date)}</span><span className="block text-sm font-semibold">{day.times.length ? `${day.times.length} free` : 'None'}</span>
        </button>))}</div>
      <p className="mb-2 mt-4 font-bold">Time, 30 minutes</p>
      <div className="grid max-h-64 grid-cols-3 gap-2 overflow-auto p-0.5">{times.map((time) => <button key={time} type="button" className="pick" aria-pressed={value?.date === date && value.startTime === time} onClick={() => onChange({ date, startTime: time })}>{timeText(time)}</button>)}</div>
      {value && !days.find((day) => day.date === value.date)?.times.includes(value.startTime) && <div className="mt-3"><Problem light>Someone just took {timeText(value.startTime)}. Pick another time.</Problem></div>}
    </div>
  );
}
