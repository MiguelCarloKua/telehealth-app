'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { PersonPicker, usePeople } from './PersonPicker';

const TABS = [['Visits and notes', ''], ['Medicines', '/medicines'], ['Documents', '/documents'], ['Who opened my file', '/activity']] as const;
/** Whose records are open is kept in the address, so going back and sharing a link with yourself both work. */
export function useWho() {
  const value = useSearchParams().get('for') ?? '';
  const who = /^[a-f\d]{24}$/i.test(value) ? value : '';
  return { who, query: who ? `?for=${who}` : '' };
}
export function RecordTabs({ title, on, children }: { title: string; on: string; children?: React.ReactNode }) {
  const people = usePeople(), { who, query } = useWho();
  const pick = (id: string) => window.history.pushState(null, '', id === people[0].id ? window.location.pathname : `?for=${id}`);
  const person = people.find(({ id }, i) => i > 0 && id === who);
  return <>
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4"><h1 className="title">{person ? `${person.first}’s ${title}` : `Your ${title}`}</h1>{children}</div>
    <div className="mt-5"><PersonPicker label="Whose records" people={people} value={who || null} onChange={pick} /></div>
    <nav aria-label="Records" className="mt-5 flex flex-wrap gap-1">{TABS.map(([label, path]) => <Link key={path} href={`/patient/records${path}${query}`} aria-current={path === on ? 'page' : undefined} className="navlink max-sm:!px-3">{label}</Link>)}</nav>
  </>;
}
