'use client';
import { Suspense, useState } from 'react';
import { FileInput } from '@/components/FileInput';
import { Avatar } from '@/components/people';
import { RecordTabs, useWho } from '@/components/RecordTabs';
import { Field, Loading, Problem } from '@/components/ui';
import { api, useAction, useApi } from '@/lib/client';
import { sendFile } from '@/lib/client-files';
import { sizeText } from '@/lib/files';
import { dayKey, dayText } from '@/lib/time';
import type { FileItem, Person } from '@/lib/types';

/** A small picture of the file, or the word PDF. */
export function Thumb({ file, size = 72 }: { file: Pick<FileItem, 'id' | 'kind'>; size?: number }) {
  const box = { width: size, height: size };
  return file.kind === 'pdf' ? <span style={box} className="head grid shrink-0 place-items-center rounded-2xl bg-wash text-lg font-semibold text-link">PDF</span>
    // eslint-disable-next-line @next/next/no-img-element -- private, and must not go through a shared image cache
    : <img src={`/api/documents/${file.id}`} alt="" style={box} loading="lazy" className="shrink-0 rounded-2xl bg-wash object-cover" />;
}
function Item({ file, doctors, reload }: { file: FileItem; doctors: Person[]; reload: () => Promise<void> }) {
  const [mode, setMode] = useState<'rename' | 'share' | 'delete' | null>(null), [name, setName] = useState(file.name);
  const { busy, error, run } = useAction(), rest = doctors.filter(({ id }) => !file.sharedWith.some(({ doctor }) => doctor.id === id));
  const act = (body: object | null, close = true) => run(async () => { await api(`/documents/${file.id}`, body ? 'PATCH' : 'DELETE', body ?? undefined); if (close) setMode(null); await reload(); });
  const turn = (next: typeof mode) => () => setMode(mode === next ? null : next);
  return (
    <li className="!py-5"><div className="flex flex-wrap items-center gap-x-5 gap-y-3"><Thumb file={file} /><div className="min-w-0 flex-[1_1_15rem]"><h3 className="text-xl font-bold leading-snug">{file.name}</h3><p className="text-mute">{file.from ? `Sent by ${file.from}` : 'Added'} {dayText(dayKey(file.added))}, {sizeText(file.size)}{file.visitId ? '. From a visit’s chat' : ''}</p>
        <p className="mt-0.5">{file.sharedWith.length ? <>Shared with {file.sharedWith.map(({ doctor }) => `Dr. ${doctor.last}`).join(', ')}</> : 'Only you can open it'}</p></div>
      <div className="flex flex-wrap gap-2"><a href={`/api/documents/${file.id}`} target="_blank" rel="noopener" className="btn btn-sec">Open</a><button type="button" className="btn btn-sec" aria-expanded={mode === 'share'} onClick={turn('share')}>Share</button><button type="button" className="btn btn-sec" aria-expanded={mode === 'rename'} onClick={turn('rename')}>Rename</button><button type="button" className="btn btn-sec" aria-expanded={mode === 'delete'} onClick={turn('delete')}>Delete</button></div></div>
      {mode === 'rename' && <form className="soft mt-4 flex max-w-xl flex-wrap items-end gap-3 p-5" onSubmit={(event) => { event.preventDefault(); act({ name }); }}><div className="min-w-0 flex-[1_1_14rem]"><Field label="Name">{(id) => <input id={id} required maxLength={120} className="field" value={name} onChange={(e) => setName(e.target.value)} />}</Field></div><button className="btn btn-pri" disabled={busy}>Save</button></form>}
      {mode === 'share' && <div className="soft mt-4 grid max-w-xl gap-4 p-5"><p>A doctor can open this until you remove them.</p>
        {file.sharedWith.map(({ doctor, since }) => <div key={doctor.id} className="flex flex-wrap items-center gap-3"><Avatar person={doctor} size={44} doctor /><span className="min-w-0 flex-1"><b className="block">Dr. {doctor.first} {doctor.last}</b><span className="text-base text-mute">Can open it since {dayText(dayKey(since))}</span></span><button type="button" className="btn btn-sec" disabled={busy} onClick={() => act({ unshare: doctor.id }, false)}>Remove</button></div>)}
        {rest.map((doctor) => <div key={doctor.id} className="flex flex-wrap items-center gap-3"><Avatar person={doctor} size={44} doctor /><b className="min-w-0 flex-1">Dr. {doctor.first} {doctor.last}</b><button type="button" className="btn btn-pri" disabled={busy} onClick={() => act({ share: doctor.id }, false)}>Share</button></div>)}
        {!doctors.length && <p className="text-mute">You can share with a doctor once you book a visit with them.</p>}</div>}
      {mode === 'delete' && <div className="soft mt-4 flex max-w-xl flex-wrap items-center gap-3 p-5"><p className="w-full">Delete “{file.name}”? {file.sharedWith.length ? 'Doctors you shared it with can’t open it any more.' : 'You can’t get it back.'}</p><button type="button" className="btn btn-pri" onClick={() => setMode(null)}>Keep it</button><button type="button" className="btn btn-bad" disabled={busy} onClick={() => act(null)}>Delete for good</button></div>}
      <Problem>{error}</Problem></li>
  );
}
function List() {
  const { who, query } = useWho(), { data, error, reload } = useApi<{ documents: FileItem[]; doctors: Person[] }>(`/documents${query}`), [added, setAdded] = useState('');
  const { busy, error: failed, run } = useAction();
  const add = (file: File) => { setAdded(''); run(async () => { await sendFile('/documents', file, { name: file.name.replace(/\.\w{1,5}$/, ''), ...(who ? { for: who } : {}) }); setAdded(file.name); await reload(); }); };
  return (
    <div className="wrap pb-16 pt-9"><RecordTabs title="documents" on="/documents"><FileInput label="Add a document" busy={busy} onPick={add} /></RecordTabs>
      <div className="mt-6 grid gap-2"><p className="max-w-[46em] text-mute">Test results, referrals, photos. PDF or picture, up to 4 MB. Nobody else can open them until you share them.</p><Problem>{failed}</Problem><p role="status" className="font-bold">{added && 'Added. Give it a clear name, and share it with your doctor if they need it.'}</p></div>
      {!data ? <Loading error={error} retry={reload} /> : data.documents.length ? <ul className="rows ruled">{data.documents.map((file) => <Item key={file.id} file={file} doctors={data.doctors} reload={reload} />)}</ul> : <p className="ruled pt-4 text-mute">No documents yet.</p>}
    </div>
  );
}
export const Documents = () => <Suspense fallback={<Loading />}><List /></Suspense>;
