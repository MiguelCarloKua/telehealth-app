'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api, useAction, useApi } from '@/lib/client';
import { addDays, dayKey } from '@/lib/time';
import type { Medicine, Template } from '@/lib/types';
import { AllergyCheck } from './AllergyCheck';
import { Icon } from './icons';
import { Field, Problem } from './ui';

export interface Draft { summary: { complaint: string; findings: string; diagnosis: string; advice: string; followUp: string }; medicines: Medicine[]; allergyChecked: boolean }
export const newDraft = (complaint = ''): Draft => ({ summary: { complaint, findings: '', diagnosis: '', advice: '', followUp: '' }, medicines: [], allergyChecked: false });
export const NEW: Medicine = { name: '', dosage: '', frequency: 'Once a day', duration: '', instructions: '' };

/** Changing any medicine clears the allergy tick, so it always covers what is on screen. */
export function MedicineFields({ draft, onChange, allergies }: { draft: Draft; onChange: (draft: Draft) => void; allergies: string[] }) {
  const { medicines } = draft, change = (next: Medicine[]) => onChange({ ...draft, medicines: next, allergyChecked: false });
  const set = (i: number, key: keyof Medicine) => (event: { target: { value: string } }) => change(medicines.map((medicine, n) => (n === i ? { ...medicine, [key]: event.target.value } : medicine)));
  return <div className="grid gap-4">{medicines.map((medicine, i) => (
    <fieldset key={i} className="grid gap-3 rounded-2xl bg-card p-4 sm:grid-cols-2"><legend className="sr-only">Medicine {i + 1}</legend>
      <Field label="Medicine">{(id) => <input id={id} required className="field" value={medicine.name} onChange={set(i, 'name')} />}</Field><Field label="Dosage">{(id) => <input id={id} required placeholder="500 mg" className="field" value={medicine.dosage} onChange={set(i, 'dosage')} />}</Field>
      <Field label="How often">{(id) => <select id={id} className="field" value={medicine.frequency} onChange={set(i, 'frequency')}>{['Once a day', 'Twice a day', 'Three times a day', 'Every 6 hours', 'Every 8 hours', 'As needed'].map((text) => <option key={text}>{text}</option>)}</select>}</Field><Field label="For how long">{(id) => <input id={id} required placeholder="7 days" className="field" value={medicine.duration} onChange={set(i, 'duration')} />}</Field>
      <div className="sm:col-span-2"><Field label="Instructions">{(id) => <input id={id} placeholder="Optional" className="field" value={medicine.instructions} onChange={set(i, 'instructions')} />}</Field></div>
      <button type="button" className="min-h-11 justify-self-start font-bold text-link underline" onClick={() => change(medicines.filter((_, n) => n !== i))}>Remove</button>
    </fieldset>))}
    {medicines.length > 0 && <AllergyCheck names={medicines.map(({ name }) => name)} allergies={allergies} checked={draft.allergyChecked} onChange={(allergyChecked) => onChange({ ...draft, allergyChecked })} />}
    <button type="button" className="btn btn-sec" onClick={() => change([...medicines, NEW])}><Icon name="plus" />{medicines.length ? 'Add another medicine' : 'Add prescription'}</button></div>;
}
/** Fills the empty parts from one of the doctor's own templates. What is already typed stays. */
function FromTemplate({ draft, onChange }: { draft: Draft; onChange: (draft: Draft) => void }) {
  const { data, reload } = useApi<Template[]>('/templates'), [name, setName] = useState<string | null>(null), [note, setNote] = useState(''), { busy, error, run } = useAction();
  const { complaint, findings, diagnosis, advice } = draft.summary, parts = { complaint, findings, diagnosis, advice };
  const use = (id: string) => { const found = data?.find((item) => item.id === id); if (!found) return; const fill = (old: string, next: string) => (old.trim() ? old : next); onChange({ ...draft, summary: { ...draft.summary, complaint: fill(complaint, found.complaint), findings: fill(findings, found.findings), diagnosis: fill(diagnosis, found.diagnosis), advice: fill(advice, found.advice) } }); setNote(`Filled the empty parts from “${found.name}”. Check each one.`); };
  const save = () => run(async () => { await api('/templates', 'POST', { name, ...parts }); setName(null); setNote('Saved as a template.'); await reload(); });
  return <div className="grid gap-2">
    {!!data?.length && <Field label="Start from a template">{(id) => <select id={id} className="field" value="" onChange={(e) => use(e.target.value)}><option value="">Choose one</option>{data.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>}</Field>}
    <div className="flex flex-wrap gap-x-6">{(findings || diagnosis || advice) && name === null && <button type="button" className="link" onClick={() => setName('')}>Save this as a template</button>}<Link href="/doctor/templates" target="_blank" className="link">My templates</Link></div>
    {name !== null && <div className="flex flex-wrap items-end gap-2.5"><div className="min-w-0 flex-1"><Field label="Template name">{(id) => <input id={id} maxLength={80} className="field" value={name} onChange={(e) => setName(e.target.value)} />}</Field></div><button type="button" className="btn btn-sec" disabled={busy || !name.trim()} onClick={save}>Save template</button></div>}
    <Problem>{error}</Problem>{note && <p role="status">{note}</p>}</div>;
}
export function SummaryFields({ draft, onChange }: { draft: Draft; onChange: (draft: Draft) => void }) {
  const [today] = useState(() => dayKey(new Date()));
  const area = (key: 'complaint' | 'findings' | 'diagnosis' | 'advice', label: string, placeholder = '', rows = 2) => <Field label={label}>{(id) => <textarea id={id} rows={rows} maxLength={2000} placeholder={placeholder} className="field" value={draft.summary[key]} onChange={(e) => onChange({ ...draft, summary: { ...draft.summary, [key]: e.target.value } })} />}</Field>;
  return <><FromTemplate draft={draft} onChange={onChange} />{area('complaint', 'Chief complaint')}{area('findings', 'Findings', 'What you saw or were told')}{area('diagnosis', 'Diagnosis', 'Your assessment')}{area('advice', 'Recommendations', 'What the patient should do next', 3)}
    <Field label="Follow-up date" hint="Optional. The patient can book it in one tap.">{(id) => <input id={id} type="date" min={addDays(today, 1)} max={addDays(today, 730)} className="field" value={draft.summary.followUp} onChange={(e) => onChange({ ...draft, summary: { ...draft.summary, followUp: e.target.value } })} />}</Field></>;
}
