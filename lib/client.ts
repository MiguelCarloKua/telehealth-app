'use client';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }

export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, { method, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch { throw new ApiError(0, 'We couldn’t reach LinKod. Check your connection and try again.'); }
  const data = await response.json().catch(() => null);
  if (response.status === 401 && !path.startsWith('/auth/')) { window.location.assign('/auth/login'); }
  if (!response.ok) throw new ApiError(response.status, data?.error ?? 'Something went wrong. Please try again.');
  return data as T;
}
export const problem = (error: unknown) => (error instanceof ApiError ? error.message : 'Something went wrong. Please try again.');

/** Loads data, and keeps it fresh when `every` (milliseconds) is given. A failed refresh keeps what is already on screen. */
export function useApi<T>(path: string | null, every = 0) {
  const [state, setState] = useState<{ path: string | null; data: T | null; error: string }>({ path, data: null, error: '' });
  const latest = useRef(0);
  const reload = useCallback(async () => {
    if (!path) return;
    const turn = ++latest.current;
    try {
      const data = await api<T>(path);
      if (turn === latest.current) setState({ path, data, error: '' });
    } catch (error) {
      if (turn === latest.current) setState((old) => ({ path, data: old.path === path ? old.data : null, error: problem(error) }));
    }
  }, [path]);
  useEffect(() => {
    const first = setTimeout(reload, 0);
    const timer = every ? setInterval(() => { if (!document.hidden) reload(); }, every) : undefined;
    const turns = latest;
    return () => { clearTimeout(first); clearInterval(timer); turns.current++; };
  }, [reload, every]);
  const current = state.path === path;
  return { data: current ? state.data : null, error: current ? state.error : '', reload };
}

let time = Date.now();
const watchTime = (changed: () => void) => {
  time = Date.now();
  const timer = setInterval(() => { time = Date.now(); changed(); }, 10_000);
  return () => clearInterval(timer);
};
/** The current time, so cards change by themselves. Null while the page is rendered on the server. */
export function useNow() {
  const value = useSyncExternalStore<number | null>(watchTime, () => time, () => null);
  return value === null ? null : new Date(value);
}

/** Runs something once at a time, with its error message. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (work: () => Promise<unknown>) => {
    if (busy) return false;
    setBusy(true); setError('');
    try { await work(); return true; } catch (failure) { setError(problem(failure)); return false; } finally { setBusy(false); }
  };
  return { busy, error, setError, run };
}
