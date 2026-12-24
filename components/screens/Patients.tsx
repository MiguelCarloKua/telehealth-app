'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Avatar } from '@/components/people';
import { Field, Loading } from '@/components/ui';
import { useApi } from '@/lib/client';
import type { Person } from '@/lib/types';

export function Patients() {
  const { data, error, reload } = useApi<(Person & { email: string; contact: string })[]>('/patients');
  const [search, setSearch] = useState('');
  if (!data) return <Loading error={error} retry={reload} />;
  const list = data.filter((person) => `${person.first} ${person.last} ${person.email}`.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <div className="wrap pb-16 pt-9"><h1 className="title mb-6">Your patients</h1><div className="max-w-xl"><Field label="Name or email">{(id) => <input id={id} type="search" className="field" value={search} onChange={(e) => setSearch(e.target.value)} />}</Field></div>
      <ul className="ruled !mt-8">{list.map((person) => <li key={person.id}><Link href={`/doctor/patients/${person.id}/records`} className="group flex items-center gap-4 border-b border-line py-3.5"><Avatar person={person} size={60} /><span className="min-w-0 flex-1"><span className="head block text-[1.375rem] font-semibold group-hover:underline">{person.first} {person.last}</span><span className="block text-mute">{person.contact || person.email}</span></span><span className="font-bold text-link underline">Open file</span></Link></li>)}</ul>
      {!list.length && <p className="pt-4 text-mute">{data.length ? 'No patient matches that.' : 'People show up here once they book you.'}</p>}</div>
  );
}
