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
