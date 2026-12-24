'use client';
import { useState } from 'react';
import { Icon } from '@/components/icons';
import { Field, Loading, Problem } from '@/components/ui';
import { api, useAction, useApi } from '@/lib/client';
import type { Template } from '@/lib/types';

const EMPTY = { name: '', complaint: '', findings: '', diagnosis: '', advice: '' };
const PARTS = [['complaint', 'Chief complaint'], ['findings', 'Findings'], ['diagnosis', 'Diagnosis'], ['advice', 'Recommendations']] as const;
function Editor({ template, saved, close }: { template?: Template; saved: () => void; close: () => void }) {
  const [form, setForm] = useState(template ?? EMPTY), { busy, error, run } = useAction();
  const set = (key: keyof typeof EMPTY) => (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value });
  return (
    <form className="soft grid max-w-3xl gap-4 p-[clamp(20px,2.5vw,30px)]" onSubmit={(event) => { event.preventDefault(); run(async () => { await api(template ? `/templates/${template.id}` : '/templates', template ? 'PATCH' : 'POST', form); saved(); }); }}>
      <Field label="Name">{(id) => <input id={id} required maxLength={80} placeholder="Common cold" className="field" value={form.name} onChange={set('name')} />}</Field>
      {PARTS.map(([key, label]) => <Field key={key} label={label}>{(id) => <textarea id={id} rows={2} maxLength={2000} className="field" value={form[key]} onChange={set(key)} />}</Field>)}
      <Problem>{error}</Problem><div className="flex flex-wrap gap-3"><button className="btn btn-pri" disabled={busy}>Save template</button><button type="button" className="btn btn-sec" onClick={close}>Cancel</button></div>
    </form>
  );
}
function Item({ template, reload }: { template: Template; reload: () => void }) {
  const [mode, setMode] = useState<'edit' | 'delete' | null>(null), { busy, error, run } = useAction();
  if (mode === 'edit') return <li><Editor template={template} saved={() => { setMode(null); reload(); }} close={() => setMode(null)} /></li>;
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-10 gap-y-3 !py-5"><div className="min-w-0 max-w-3xl flex-[1_1_22rem]"><h2 className="text-[1.375rem]">{template.name}</h2>{PARTS.map(([key, label]) => template[key] && <p key={key} className="mt-1"><span className="text-mute">{label}:</span> {template[key]}</p>)}</div>
      {mode === 'delete' ? <div className="flex flex-wrap gap-2.5"><button type="button" className="btn btn-pri" onClick={() => setMode(null)}>Keep it</button><button type="button" className="btn btn-bad" disabled={busy} onClick={() => run(async () => { await api(`/templates/${template.id}`, 'DELETE'); reload(); })}>Delete</button></div>
        : <div className="flex flex-wrap gap-2.5"><button type="button" className="btn btn-sec" onClick={() => setMode('edit')}>Edit</button><button type="button" className="btn btn-sec" onClick={() => setMode('delete')}>Delete</button></div>}<Problem>{error}</Problem></li>
  );
}
export function Templates() {
  const { data, error, reload } = useApi<Template[]>('/templates'), [adding, setAdding] = useState(false);
  if (!data) return <Loading error={error} retry={reload} />;
  return (
    <div className="wrap pb-16 pt-9"><div className="flex flex-wrap items-center justify-between gap-4"><h1 className="title">Note templates</h1>{!adding && <button type="button" className="btn btn-pri" onClick={() => setAdding(true)}><Icon name="plus" />New template</button>}</div>
      <p className="mt-3 max-w-[46em] text-mute">Words you write often. Pick one while you write a summary, then change what’s different this time. Only you see these.</p>
      {adding && <div className="mt-7"><Editor saved={() => { setAdding(false); reload(); }} close={() => setAdding(false)} /></div>}
      {data.length ? <ul className="rows ruled !mt-8">{data.map((template) => <Item key={template.id} template={template} reload={reload} />)}</ul> : !adding && <p className="ruled !mt-8 pt-4 text-mute">None yet.</p>}
    </div>
  );
}
