'use client';
import Link from 'next/link';
import { useState } from 'react';
import { PasswordInput } from '@/components/PasswordInput';
import { Field, Problem, Tick } from '@/components/ui';
import { api, useAction } from '@/lib/client';
import { saveDownload } from '@/lib/client-files';
import { Part, useInstant, type PageProps } from './parts';

function Sees({ me }: PageProps) {
  const { now, change, note } = useInstant(me.settings.privacy, (privacy) => ({ privacy }));
  const tick = (key: keyof typeof now, label: string, hint: string) => <Tick label={label} hint={hint} checked={now[key]} onChange={(on) => change({ ...now, [key]: on })} />;
  return <><p className="mb-5 max-w-[42em]">A doctor you have a visit with always sees your name, age, allergies, conditions and the medicines you take now, so they can treat you safely.</p>
    <div className="grid gap-5">{tick('otherNotes', 'Show notes and prescriptions from other doctors', 'If this is off, each doctor only reads what they wrote.')}{tick('contact', 'Show my phone number and email', 'For your doctor, if a call drops.')}{tick('ratingName', 'Show my name on ratings', 'Your first name and last initial. If this is off, it says “A patient”.')}</div>{note}</>;
}
function Download({ me }: PageProps) {
  const [password, setPassword] = useState(''), [done, setDone] = useState(false), { busy, error, run } = useAction();
  return (
    <form className="grid max-w-sm gap-4" onSubmit={(event) => { event.preventDefault(); setDone(false); run(async () => { await saveDownload('/me/download', { password }, 'linkod-data.zip'); setPassword(''); setDone(true); }); }}>
      <Field label={`Your password, to download`} hint={me.role === 'patient' ? 'It holds health details. Keep it somewhere safe.' : undefined}>{(id) => <PasswordInput id={id} autoComplete="current-password" value={password} onChange={setPassword} />}</Field>
      <Problem>{error}</Problem><div className="flex flex-wrap items-center gap-4"><button className="btn btn-sec" disabled={busy}>{busy ? 'Getting it ready…' : 'Download my data'}</button><span role="status" className="font-bold">{done && 'Downloaded'}</span></div>
    </form>
  );
}
function Close({ doctor }: { doctor: boolean }) {
  const [open, setOpen] = useState(false), [password, setPassword] = useState('');
  const { busy, error, run } = useAction();
  return <>
    <p className="max-w-[42em]">{doctor ? 'Your upcoming visits are cancelled and your profile is removed. Patients keep the notes you wrote, with your name on them.' : 'Your visits, records, documents and chats are deleted for good, and so is everything about your family here.'}</p>
    {!open ? <button type="button" className="btn btn-sec mt-4" onClick={() => setOpen(true)}>Delete my account</button> : <form className="mt-4 grid max-w-sm gap-4" onSubmit={(event) => { event.preventDefault(); run(async () => { await api('/me', 'DELETE', { password }); window.location.assign('/'); }); }}><Field label="Your password, to confirm">{(id) => <PasswordInput id={id} autoComplete="current-password" value={password} onChange={setPassword} />}</Field><Problem>{error}</Problem><div className="flex flex-wrap gap-3"><button type="button" className="btn btn-pri" onClick={() => setOpen(false)}>Keep my account</button><button className="btn btn-bad" disabled={busy}>Delete for good</button></div></form>}
  </>;
}
export function Privacy(props: PageProps) {
  const patient = props.me.role === 'patient';
  return <>
    {patient ? <><Part title="What doctors see" about="This also covers the family members you look after."><Sees {...props} /></Part>
      <Part title="Who opened my file" about="Every time a doctor opens your file or a document, we write it down."><Link href="/patient/records/activity" className="btn btn-sec">See who opened it</Link></Part></>
      : <Part title="What patients see"><p className="max-w-[42em]">Your name, picture, specialty, clinic area, languages, fee and ratings. Your email, phone number and license number stay private, except that your license number is printed on your prescriptions. Patients can see when you opened their file.</p></Part>}
    <Part title="Your data" about={patient ? 'Everything LinKod keeps about you and your family, with your documents, in one zip file. Notes a doctor keeps for themselves are not in it.' : 'Your details, hours, templates and ratings, in one zip file.'}><Download {...props} /></Part>
    <Part title="Delete account"><Close doctor={!patient} /></Part>
  </>;
}
