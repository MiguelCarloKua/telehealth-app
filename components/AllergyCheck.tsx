'use client';
import { allergyMatches } from '@/lib/medicines';
import { Tick } from './ui';

/** The server makes the same check, so this can't be skipped. */
export function AllergyCheck({ names, allergies, checked, onChange }: { names: string[]; allergies: string[]; checked: boolean; onChange: (checked: boolean) => void }) {
  const found = names.map((name) => [name, allergyMatches(name, allergies)] as const).filter(([, matches]) => matches.length);
  if (!allergies.length) return null;
  if (!found.length) return <p className="text-base text-mute">Listed allergies: <b>{allergies.join(', ')}</b>. LinKod only spots the same words. It doesn’t know which medicines are related.</p>;
  return <div role="alert" className="on grid gap-3 rounded-2xl bg-[#a3123a] p-5 text-white">{found.map(([name, matches]) => <p key={name} className="text-lg font-bold">{name} matches a listed allergy: {matches.join(', ')}</p>)}<Tick checked={checked} onChange={onChange} label="I checked. It’s safe for this patient." /></div>;
}
