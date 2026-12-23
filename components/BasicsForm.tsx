'use client';
import { useState } from 'react';
import { api, useAction } from '@/lib/client';
import type { Me } from '@/lib/types';
import { AreaSelect } from './AreaSelect';
import { commaList, Field, Problem } from './ui';

export function BasicsForm({ me, label, saved }: { me: Me; label: string; saved: () => void }) {
  const [form, setForm] = useState({ height: String(me.height ?? ''), weight: String(me.weight ?? ''), bloodType: me.bloodType ?? '', area: me.area ?? '', allergies: me.allergies.join(', '), conditions: me.conditions.join(', ') });
  const { busy, error, run } = useAction();
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value });
  const submit = (event: React.FormEvent) => { event.preventDefault(); run(async () => { await api('/me', 'PATCH', { ...form, area: form.area || undefined, allergies: commaList(form.allergies), conditions: commaList(form.conditions) }); saved(); }); };
  return (
    <form onSubmit={submit} className="grid gap-5"><div className="grid gap-5 sm:grid-cols-2">
      <Field label="Height in cm">{(id) => <input id={id} type="number" inputMode="decimal" required min={30} max={260} step="any" className="field" value={form.height} onChange={set('height')} />}</Field>
      <Field label="Weight in kg">{(id) => <input id={id} type="number" inputMode="decimal" required min={1} max={400} step="any" className="field" value={form.weight} onChange={set('weight')} />}</Field>
      <Field label="Blood type">{(id) => <select id={id} className="field" value={form.bloodType} onChange={set('bloodType')}><option value="">I don’t know</option>{['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((type) => <option key={type}>{type}</option>)}</select>}</Field>
      <Field label="Your area" hint="Used to show how far each doctor is.">{(id) => <AreaSelect id={id} value={form.area} onChange={(area) => setForm({ ...form, area })} />}</Field></div>
      <Field label="Allergies" hint="Put a comma between them. Leave it empty if you have none.">{(id) => <input id={id} className="field" value={form.allergies} onChange={set('allergies')} />}</Field>
      <Field label="Conditions" hint="Things like asthma or high blood pressure.">{(id) => <input id={id} className="field" value={form.conditions} onChange={set('conditions')} />}</Field>
      <Problem>{error}</Problem><button className="btn btn-pri justify-self-start" disabled={busy}>{busy ? 'Saving…' : label}</button></form>
  );
}
