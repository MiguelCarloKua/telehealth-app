'use client';
import Link from 'next/link';
import { useState } from 'react';
import { BasicsForm } from '@/components/BasicsForm';
import { Icon } from '@/components/icons';
import { PasswordInput } from '@/components/PasswordInput';
import { Avatar } from '@/components/people';
import { Choices, Fact, Field, Loading, Problem } from '@/components/ui';
import { api, useAction, useApi, useNow } from '@/lib/client';
import { dayKey, daysBetween } from '@/lib/time';
import type { FamilyMember, Relation } from '@/lib/types';
import { bmi } from '@/lib/visits';

const RELATIONS = [['child', 'My child'], ['parent', 'My parent'], ['other', 'Someone else']] as const;
const WORD: Record<Relation, string> = { child: 'Your child', parent: 'Your parent', other: 'Family' };
function Details({ member, saved, close }: { member?: FamilyMember; saved: () => void; close: () => void }) {
  const [form, setForm] = useState({ first: member?.first ?? '', last: member?.last ?? '', birthday: member?.birthday ?? '', gender: member?.gender ?? '' }), [relation, setRelation] = useState<Relation>(member?.relation ?? 'child');
  const { busy, error, run } = useAction(), set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value });
  return (
    <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); run(async () => { await api(member ? `/family/${member.id}` : '/family', member ? 'PATCH' : 'POST', { ...form, relation }); saved(); }); }}>
      <Choices label="Who are they to you?" options={RELATIONS} value={relation} onChange={setRelation} />
      <div className="grid gap-5 sm:grid-cols-2"><Field label="First name">{(id) => <input id={id} required maxLength={80} className="field" value={form.first} onChange={set('first')} />}</Field><Field label="Last name">{(id) => <input id={id} required maxLength={80} className="field" value={form.last} onChange={set('last')} />}</Field>
        <Field label="Date of birth">{(id) => <input id={id} type="date" required className="field" value={form.birthday} onChange={set('birthday')} />}</Field><Field label="Gender">{(id) => <select id={id} required className="field" value={form.gender} onChange={set('gender')}><option value="" disabled>Choose</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select>}</Field></div>
      <Problem>{error}</Problem><div className="flex flex-wrap gap-3"><button className="btn btn-pri" disabled={busy}>{busy ? 'Saving…' : member ? 'Save' : 'Add them'}</button><button type="button" className="btn btn-sec" onClick={close}>Go back</button></div>
    </form>
  );
}
function Remove({ member, done, close }: { member: FamilyMember; done: () => void; close: () => void }) {
  const [password, setPassword] = useState(''), { busy, error, run } = useAction();
  return <form className="grid max-w-md gap-4" onSubmit={(event) => { event.preventDefault(); run(async () => { await api(`/family/${member.id}`, 'DELETE', { password }); done(); }); }}><p>{member.first}’s visits, records, medicines and documents are deleted for good. Upcoming visits are cancelled.</p><Field label="Your password, to confirm">{(id) => <PasswordInput id={id} autoComplete="current-password" value={password} onChange={setPassword} />}</Field><Problem>{error}</Problem><div className="flex flex-wrap gap-3"><button type="button" className="btn btn-pri" onClick={close}>Keep {member.first}</button><button className="btn btn-bad" disabled={busy}>Remove for good</button></div></form>;
}
function Member({ member, today, reload }: { member: FamilyMember; today: string; reload: () => void }) {
  const [mode, setMode] = useState<'basics' | 'details' | 'remove' | null>(null), close = () => setMode(null), age = Math.floor(daysBetween(member.birthday, today) / 365.2425);
  const saved = () => { close(); reload(); }, turn = (next: typeof mode) => () => setMode(mode === next ? null : next);
  return (
    <li className="border-b border-line py-8"><div className="flex flex-wrap items-center gap-x-10 gap-y-6"><Avatar person={member} size={104} /><div className="min-w-0 flex-[1_1_240px]"><h2 className="text-[1.875rem]">{member.first} {member.last}</h2><p className="text-mute">{WORD[member.relation]}, {age < 1 ? 'under 1 year old' : `${age} ${age === 1 ? 'year' : 'years'} old`}</p><div className="mt-4 flex flex-wrap gap-3"><Link href={`/patient/doctors?for=${member.id}`} className="btn btn-pri">Book a visit</Link><Link href={`/patient/records?for=${member.id}`} className="btn btn-sec">Open records</Link></div></div>
      <dl className="grid flex-[2_1_340px] grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3"><Fact name="Allergies">{member.allergies.join(', ') || 'None listed'}</Fact><Fact name="Conditions">{member.conditions.join(', ') || 'None listed'}</Fact><Fact name="Blood type">{member.bloodType ?? 'Not added'}</Fact><Fact name="Height">{member.height ? `${member.height} cm` : 'Not added'}</Fact><Fact name="Weight">{member.weight ? `${member.weight} kg` : 'Not added'}</Fact>{age >= 18 && <Fact name="BMI">{bmi(member.height, member.weight) ?? 'Not added'}</Fact>}</dl></div>
      <div className="mt-4 flex flex-wrap gap-x-7"><button type="button" className="link" aria-expanded={mode === 'basics'} onClick={turn('basics')}>Change health basics</button><button type="button" className="link" aria-expanded={mode === 'details'} onClick={turn('details')}>Change name or date of birth</button><button type="button" className="link" aria-expanded={mode === 'remove'} onClick={turn('remove')}>Remove</button></div>
      {mode && <div className="soft mt-4 max-w-3xl p-[clamp(20px,2.5vw,30px)]">{mode === 'basics' ? <BasicsForm me={member} label="Save" saved={saved} /> : mode === 'details' ? <Details member={member} saved={saved} close={close} /> : <Remove member={member} done={saved} close={close} />}</div>}
    </li>
  );
}
export function Family() {
  const now = useNow(), { data, error, reload } = useApi<FamilyMember[]>('/family'), [adding, setAdding] = useState(false);
  if (!data || !now) return <Loading error={error} retry={reload} />;
  return (
    <div className="wrap pb-16 pt-9"><div className="flex flex-wrap items-center justify-between gap-4"><h1 className="title">Your family</h1>{!adding && data.length > 0 && <button type="button" className="btn btn-pri" onClick={() => setAdding(true)}><Icon name="plus" />Add someone</button>}</div>
      <p className="mt-3 max-w-[46em] text-mute">Look after a child or a parent here. They don’t log in. You book for them, join their visits and keep their records.</p>
      {adding && <section className="soft mt-7 max-w-3xl p-[clamp(20px,2.5vw,30px)]"><h2 className="sub mb-5">Add someone</h2><Details saved={() => { setAdding(false); reload(); }} close={() => setAdding(false)} /></section>}
      {data.length ? <ul className="ruled !mt-8">{data.map((member) => <Member key={member.id} member={member} today={dayKey(now)} reload={reload} />)}</ul> : !adding && <section className="on panel mt-8 p-[clamp(26px,4.5vw,56px)]"><h2 className="text-[clamp(2rem,4vw,3rem)]">Nobody added yet</h2><p className="mt-3 text-xl text-soft">Each person gets their own allergies, medicines, documents and visits.</p><button type="button" className="btn btn-go mt-6" onClick={() => setAdding(true)}>Add someone</button></section>}
    </div>
  );
}
