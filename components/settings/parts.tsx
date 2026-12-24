'use client';
import { refreshMe } from '@/components/Shell';
import { Problem, Saved } from '@/components/ui';
import { api, useAction } from '@/lib/client';
import type { Me } from '@/lib/types';
import { useState } from 'react';

export interface PageProps { me: Me; reload: () => Promise<void> | void }
export const Part = ({ title, about, children }: { title: string; about?: string; children: React.ReactNode }) => (
  <section className="border-t-3 border-ink pb-10 pt-5"><h2 className="sub">{title}</h2>{about && <p className="mt-1.5 max-w-[42em] text-mute">{about}</p>}<div className="mt-5">{children}</div></section>
);
/** The line under a form: the problem, the button, and a word once it worked. */
export function SaveRow({ label = 'Save', busy, error, saved }: { label?: string; busy: boolean; error: string; saved: boolean }) {
  return <div className="grid gap-3"><Problem>{error}</Problem><div className="flex items-center gap-4"><button className="btn btn-pri" disabled={busy}>{busy ? 'Saving…' : label}</button><Saved on={saved} /></div></div>;
}
/** For choices that save the moment you tap them. A change that fails goes back to what the server has. */
export function useInstant<T>(value: T, body: (value: T) => object) {
  const [now, setNow] = useState(value), [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();
  const change = async (next: T) => {
    if (busy) return;
    const before = now;
    setNow(next); setSaved(false);
    if (await run(async () => { await api('/me/settings', 'PATCH', body(next)); refreshMe(); })) setSaved(true); else setNow(before);
  };
  return { now, change, busy, note: <div className="mt-3 min-h-6"><Problem>{error}</Problem><Saved on={saved && !error} /></div> };
}
