'use client';
import { useEffect, useState } from 'react';

/** Takes the secret after the # in an emailed link, then clears it from the address bar and the history. Null until it is read. */
export function useLinkSecret() {
  const [secret, setSecret] = useState<string | null>(null);
  useEffect(() => {
    const read = () => { const found = window.location.hash.slice(1); setSecret((old) => found || old || ''); if (found) window.history.replaceState(null, '', window.location.pathname); };
    const first = setTimeout(read, 0);
    window.addEventListener('hashchange', read); // the same page opened again with a newer link
    return () => { clearTimeout(first); window.removeEventListener('hashchange', read); };
  }, []);
  return secret;
}
