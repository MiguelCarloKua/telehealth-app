'use client';
import { useState } from 'react';
import { PasswordInput } from '@/components/PasswordInput';
import { Field, Problem } from '@/components/ui';
import { api, useAction, useApi, useNow } from '@/lib/client';
import { PASSWORD_RULE } from '@/lib/password';
import { clock, dayKey, relativeDay, timeText } from '@/lib/time';
import type { Device } from '@/lib/types';
import { Part, SaveRow, type PageProps } from './parts';

function Password({ changed }: { changed: () => void }) {
  const [password, setPassword] = useState(''), [newPassword, setNew] = useState(''), [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();
  return (
    <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); setSaved(false); run(async () => { await api('/me', 'PATCH', { password, newPassword }); setPassword(''); setNew(''); setSaved(true); changed(); }); }}>
      <div className="grid gap-5 sm:grid-cols-2"><Field label="Current password">{(id) => <PasswordInput id={id} autoComplete="current-password" value={password} onChange={setPassword} />}</Field><Field label="New password" hint={PASSWORD_RULE}>{(id) => <PasswordInput id={id} autoComplete="new-password" value={newPassword} onChange={setNew} />}</Field></div>
      <SaveRow label="Change password" busy={busy} error={error} saved={saved} />
    </form>
  );
}

function Codes({ codes, done }: { codes: string[]; done: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="soft grid max-w-xl gap-4 p-6"><h3 className="text-xl font-bold">Save your recovery codes</h3><p>If you lose your phone, each code lets you log in once. We only show them now. Write them down, or keep them in a password manager.</p>
      <ul className="grid grid-cols-2 gap-x-8 gap-y-1.5 rounded-2xl bg-card p-5 font-mono text-lg select-all">{codes.map((code) => <li key={code}>{code}</li>)}</ul>
      <div className="flex flex-wrap gap-3"><button type="button" className="btn btn-pri" onClick={done}>I saved them</button><button type="button" className="btn btn-sec" onClick={() => navigator.clipboard?.writeText(codes.join('\n')).then(() => setCopied(true), () => {})}>{copied ? 'Copied' : 'Copy'}</button></div></div>
  );
}
const Square = ({ rows }: { rows: string[] }) => (
  <svg role="img" aria-label="QR code for your authenticator app" viewBox={`-4 -4 ${rows.length + 8} ${rows.length + 8}`} className="w-56 max-w-full rounded-2xl bg-white" shapeRendering="crispEdges"><path fill="#0b1f4b" d={rows.map((row, y) => [...row].map((dark, x) => (dark === '1' ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('')} /></svg>
);
const CodeInput = ({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) => <input id={id} required autoComplete="one-time-code" maxLength={16} className="field max-w-56 font-mono text-lg" value={value} onChange={(e) => onChange(e.target.value)} />;
type Step = 'rest' | 'start' | 'scan' | 'codes' | 'off' | 'again';
function TwoStep({ me, reload }: PageProps) {
  const [step, setStep] = useState<Step>('rest'), [password, setPassword] = useState(''), [code, setCode] = useState(''), [setup, setSetup] = useState<{ secret: string; link: string; qr: string[] } | null>(null), [codes, setCodes] = useState<string[]>([]);
  const { busy, error, setError, run } = useAction(), { on, ready, codesLeft } = me.twoStep;
  const go = (next: Step) => { setStep(next); setPassword(''); setCode(''); setError(''); };
  const send = <T,>(body: object, then: (answer: T) => void) => (event: React.FormEvent) => { event.preventDefault(); run(async () => { then(await api<T>('/me/two-step', 'POST', body)); reload(); }); };
  const pass = <Field label="Your password">{(id) => <PasswordInput id={id} autoComplete="current-password" value={password} onChange={setPassword} />}</Field>;
  const back = <button type="button" className="btn btn-sec" onClick={() => go('rest')}>Go back</button>;
  if (step === 'codes') return <Codes codes={codes} done={() => go('rest')} />;
  if (!ready) return <p className="text-mute">{on ? 'Two-step login is on, but this server is missing the key it needs to check codes. Whoever runs it has to add it back.' : 'This server isn’t set up for two-step login yet.'}</p>;
  if (step === 'start') return <form className="grid max-w-sm gap-4" onSubmit={send<typeof setup>({ action: 'start', password }, (answer) => { setSetup(answer); go('scan'); })}>{pass}<Problem>{error}</Problem><div className="flex flex-wrap gap-3"><button className="btn btn-pri" disabled={busy}>Continue</button>{back}</div></form>;
  if (step === 'scan' && setup) return (
    <form className="grid gap-6" onSubmit={send<{ codes: string[] }>({ action: 'confirm', code }, (answer) => { setCodes(answer.codes); go('codes'); setSetup(null); })}>
      <div className="flex flex-wrap items-start gap-x-8 gap-y-5"><Square rows={setup.qr} /><div className="min-w-0 flex-[1_1_16rem]"><p>Scan this with an authenticator app, like Google Authenticator or 1Password. It then shows a new code every 30 seconds.</p><p className="mt-4 text-mute">On this phone? <a href={setup.link} className="font-bold text-link underline">Open your app</a>, or type this key:</p><p className="mt-1 break-all font-mono text-lg select-all">{setup.secret.replace(/(.{4})/g, '$1 ').trim()}</p></div></div>
      <Field label="Code from the app">{(id) => <CodeInput id={id} value={code} onChange={setCode} />}</Field><Problem>{error}</Problem><div className="flex flex-wrap gap-3"><button className="btn btn-pri" disabled={busy}>Turn on two-step login</button>{back}</div>
    </form>
  );
  if (step === 'again') return <form className="grid max-w-sm gap-4" onSubmit={send<{ codes: string[] }>({ action: 'codes', password }, (answer) => { setCodes(answer.codes); go('codes'); })}><p>Your old recovery codes stop working.</p>{pass}<Problem>{error}</Problem><div className="flex flex-wrap gap-3"><button className="btn btn-pri" disabled={busy}>Get new codes</button>{back}</div></form>;
  if (step === 'off') return <form className="grid max-w-sm gap-4" onSubmit={send({ action: 'off', password, code }, () => go('rest'))}>{pass}<Field label="Code from your app" hint="Or a recovery code">{(id) => <CodeInput id={id} value={code} onChange={setCode} />}</Field><Problem>{error}</Problem><div className="flex flex-wrap gap-3"><button className="btn btn-bad" disabled={busy}>Turn it off</button>{back}</div></form>;
  return on ? <><p><b>On.</b> You have {codesLeft} recovery {codesLeft === 1 ? 'code' : 'codes'} left.</p><div className="mt-4 flex flex-wrap gap-3"><button type="button" className="btn btn-sec" onClick={() => go('again')}>Get new recovery codes</button><button type="button" className="btn btn-sec" onClick={() => go('off')}>Turn off</button></div></>
    : <button type="button" className="btn btn-pri" onClick={() => go('start')}>Set up two-step login</button>;
}

function Devices({ list, error, reload }: { list: Device[] | null; error: string; reload: () => void }) {
  const now = useNow(), { busy, error: failed, run } = useAction();
  if (!list || !now) return error ? <><Problem>{error}</Problem><button type="button" className="btn btn-sec mt-3" onClick={reload}>Try again</button></> : <p role="status" className="text-mute">Loading…</p>;
  const seen = ({ seen, current }: Device) => (current ? 'This device' : `Last used ${relativeDay(dayKey(seen), now).replace(/^(T|Y)/, (letter) => letter.toLowerCase())} at ${timeText(clock(seen))}`);
  const end = (path: string) => run(async () => { await api(path, 'DELETE'); reload(); });
  return <><ul className="rows ruled !mt-0">{list.map((device) => <li key={device.id} className="flex flex-wrap items-center justify-between gap-3"><span><b className="block">{device.name}</b><span className="text-mute">{seen(device)}</span></span>{!device.current && <button type="button" className="btn btn-sec" aria-label={`Log out ${device.name}`} disabled={busy} onClick={() => end(`/me/devices/${device.id}`)}>Log out</button>}</li>)}</ul>
    <Problem>{failed}</Problem>{list.length > 1 && <button type="button" className="btn btn-sec mt-5" disabled={busy} onClick={() => end('/me/devices')}>Log out all other devices</button>}</>;
}
export function Security(props: PageProps) {
  const devices = useApi<Device[]>('/me/devices');
  return <>
    <Part title="Change password" about="Every other device is logged out."><Password changed={devices.reload} /></Part>
    <Part title="Two-step login" about="After your password, you also type a code from an app on your phone. A stolen password alone then opens nothing."><TwoStep {...props} /></Part>
    <Part title="Logged-in devices" about="If you don’t know one, log it out and change your password."><Devices list={devices.data} error={devices.error} reload={devices.reload} /></Part>
  </>;
}
