'use client';
import { useId } from 'react';
import { Icon } from './icons';

export function FileInput({ label, busy, onPick, small = false }: { label: string; busy: boolean; onPick: (file: File) => void; small?: boolean }) {
  const id = useId();
  return (
    <label htmlFor={id} className={`btn ${small ? 'btn-sec !w-[52px] shrink-0 !px-0' : 'btn-pri'} has-focus-visible:outline-3 ${busy ? 'opacity-60' : 'cursor-pointer'}`}>{small ? <><Icon name="clip" /><span className="sr-only">{label}</span></> : <><Icon name="plus" />{busy ? 'Adding…' : label}</>}
      <input id={id} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onPick(file); }} /></label>
  );
}
