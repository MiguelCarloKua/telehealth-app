'use client';
import { useId } from 'react';

export function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return <div className="min-w-0"><label htmlFor={id} className="label">{label}</label>{children(id)}{hint && <p className="mt-1.5 text-base text-mute">{hint}</p>}</div>;
}
export const Problem = ({ children, light = false }: { children: React.ReactNode; light?: boolean }) =>
  children ? <p role="alert" className={`font-bold ${light ? 'text-[#ffd0db]' : 'text-badtext'}`}>{children}</p> : null;
export function Loading({ error, retry }: { error?: string; retry?: () => void }) {
  if (error) return <div className="wrap py-16"><Problem>{error}</Problem>{retry && <button type="button" className="btn btn-sec mt-4" onClick={retry}>Try again</button>}</div>;
  return <div className="wrap py-16 text-mute" role="status">Loading…</div>;
}
export const Fact = ({ name, children, light = false }: { name: string; children: React.ReactNode; light?: boolean }) =>
  <div className="min-w-0"><dt className={`text-base ${light ? 'text-[#b9caf0]' : 'text-mute'}`}>{name}</dt><dd className="font-bold">{children}</dd></div>;
export const commaList = (text: string) => text.split(',').map((item) => item.trim()).filter(Boolean);
/** One line in a list of choices, with its own tick. */
export function Tick({ checked, onChange, label, hint, disabled = false, name }: { checked: boolean; onChange: (on: boolean) => void; label: React.ReactNode; hint?: string; disabled?: boolean; name?: string }) {
  return (
    <label className={`flex min-h-11 items-start gap-3.5 ${disabled ? 'cursor-default' : 'cursor-pointer'}`}><input type="checkbox" className="check mt-0.5" aria-label={name} checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="min-w-0"><span className="block font-bold">{label}</span>{hint && <span className="block text-base text-mute">{hint}</span>}</span></label>
  );
}
export function Choices<T extends string | number>({ label, options, value, onChange, disabled }: { label: string; options: readonly (readonly [T, string])[]; value: T | T[] | null; onChange: (value: T) => void; disabled?: boolean }) {
  return <div className="flex flex-wrap gap-2" role="group" aria-label={label}>{options.map(([key, text]) => <button key={key} type="button" className="pick px-4" disabled={disabled} aria-pressed={Array.isArray(value) ? value.includes(key) : value === key} onClick={() => onChange(key)}>{text}</button>)}</div>;
}
export const Saved = ({ on, children = 'Saved' }: { on: boolean; children?: React.ReactNode }) => <span role="status" className="font-bold">{on && children}</span>;
export const Empty = ({ children }: { children: React.ReactNode }) => <p className="pt-4 text-mute">{children}</p>;
