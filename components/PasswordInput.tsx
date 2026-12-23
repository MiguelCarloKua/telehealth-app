'use client';
import { useState } from 'react';

export function PasswordInput({ id, value, onChange, autoComplete }: { id: string; value: string; onChange: (value: string) => void; autoComplete: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input id={id} type={shown ? 'text' : 'password'} required autoComplete={autoComplete} className="field pr-20" value={value} onChange={(e) => onChange(e.target.value)} />
      <button type="button" className="absolute right-1 top-1/2 min-h-11 -translate-y-1/2 rounded-xl px-3 font-bold text-link" aria-pressed={shown} aria-label="Show password" onClick={() => setShown(!shown)}>{shown ? 'Hide' : 'Show'}</button>
    </div>
  );
}
