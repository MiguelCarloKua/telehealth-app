'use client';
import { useState } from 'react';
import { addDays, dayKey } from '@/lib/time';
import type { Medicine } from '@/lib/types';
import { Icon } from './icons';
import { Field } from './ui';

export interface Draft { summary: { complaint: string; findings: string; diagnosis: string; advice: string; followUp: string }; medicines: Medicine[] }
export const newDraft = (complaint = ''): Draft => ({ summary: { complaint, findings: '', diagnosis: '', advice: '', followUp: '' }, medicines: [] });
const NEW: Medicine = { name: '', dosage: '', frequency: 'Once a day', duration: '', instructions: '' };

export function MedicineFields({ medicines, onChange }: { medicines: Medicine[]; onChange: (medicines: Medicine[]) => void }) {
  const set = (i: number, key: keyof Medicine) => (event: { target: { value: string } }) => onChange(medicines.map((medicine, n) => (n === i ? { ...medicine, [key]: event.target.value } : medicine)));
  return <div className="grid gap-4">{medicines.map((medicine, i) => (
    <fieldset key={i} className="grid gap-3 rounded-2xl bg-card p-4 sm:grid-cols-2"><legend className="sr-only">Medicine {i + 1}</legend>
      <Field label="Medicine">{(id) => <input id={id} required className="field" value={medicine.name} onChange={set(i, 'name')} />}</Field><Field label="Dosage">{(id) => <input id={id} required placeholder="500 mg" className="field" value={medicine.dosage} onChange={set(i, 'dosage')} />}</Field>
      <Field label="How often">{(id) => <select id={id} className="field" value={medicine.frequency} onChange={set(i, 'frequency')}>{['Once a day', 'Twice a day', 'Three times a day', 'Every 6 hours', 'Every 8 hours', 'As needed'].map((text) => <option key={text}>{text}</option>)}</select>}</Field><Field label="For how long">{(id) => <input id={id} required placeholder="7 days" className="field" value={medicine.duration} onChange={set(i, 'duration')} />}</Field>
      <div className="sm:col-span-2"><Field label="Instructions">{(id) => <input id={id} placeholder="Optional" className="field" value={medicine.instructions} onChange={set(i, 'instructions')} />}</Field></div>
      <button type="button" className="min-h-11 justify-self-start font-bold text-link underline" onClick={() => onChange(medicines.filter((_, n) => n !== i))}>Remove</button>
    </fieldset>))}
    <button type="button" className="btn btn-sec" onClick={() => onChange([...medicines, NEW])}><Icon name="plus" />{medicines.length ? 'Add another medicine' : 'Add prescription'}</button></div>;
}
export function SummaryFields({ draft, onChange }: { draft: Draft; onChange: (draft: Draft) => void }) {
  const [today] = useState(() => dayKey(new Date()));
  const area = (key: 'complaint' | 'findings' | 'diagnosis' | 'advice', label: string, placeholder = '', rows = 2) => <Field label={label}>{(id) => <textarea id={id} rows={rows} maxLength={2000} placeholder={placeholder} className="field" value={draft.summary[key]} onChange={(e) => onChange({ ...draft, summary: { ...draft.summary, [key]: e.target.value } })} />}</Field>;
  return <>{area('complaint', 'Chief complaint')}{area('findings', 'Findings', 'What you saw or were told')}{area('diagnosis', 'Diagnosis', 'Your assessment')}{area('advice', 'Recommendations', 'What the patient should do next', 3)}
    <Field label="Follow-up date" hint="Optional. The patient can book it in one tap.">{(id) => <input id={id} type="date" min={addDays(today, 1)} max={addDays(today, 730)} className="field" value={draft.summary.followUp} onChange={(e) => onChange({ ...draft, summary: { ...draft.summary, followUp: e.target.value } })} />}</Field></>;
}
