'use client';
import { useState } from 'react';
import { Field, Problem } from '@/components/ui';
import { api, useAction } from '@/lib/client';
import { SPECIALTIES } from '@/lib/specialties';
import type { Me } from '@/lib/types';

/** The details an admin checks. They can be corrected until the doctor is approved. */
export function DoctorDetails({ me, saved }: { me: Me; saved: () => void }) {
  const [form, setForm] = useState({ first: me.first, last: me.last, specialty: me.specialty, license: me.license, expires: me.expires ?? '' }), [done, setDone] = useState(false);
  const { busy, error, run } = useAction();
  const declined = me.approval === 'declined';
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => { setForm({ ...form, [key]: event.target.value }); setDone(false); };
  return (
    <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); run(async () => { await api('/me', 'PATCH', { ...form, expires: form.expires || null }); setDone(true); saved(); }); }}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="First name">{(id) => <input id={id} className="field" required maxLength={80} value={form.first} onChange={set('first')} />}</Field>
        <Field label="Last name">{(id) => <input id={id} className="field" required maxLength={80} value={form.last} onChange={set('last')} />}</Field>
        <Field label="Specialty">{(id) => <select id={id} className="field" value={form.specialty} onChange={set('specialty')}>{[...new Set([me.specialty, ...SPECIALTIES])].map((name) => <option key={name}>{name}</option>)}</select>}</Field>
        <Field label="License number">{(id) => <input id={id} className="field" required maxLength={40} value={form.license} onChange={set('license')} />}</Field>
        <Field label="License valid until" hint="Optional. It’s on your PRC card.">{(id) => <input id={id} type="date" className="field" value={form.expires} onChange={set('expires')} />}</Field>
      </div>
      <Problem>{error}</Problem>
      <div className="flex items-center gap-4"><button className="btn btn-pri" disabled={busy}>{declined ? 'Send again' : 'Save details'}</button><span role="status" className="font-bold">{done && 'Saved'}</span></div>
    </form>
  );
}
