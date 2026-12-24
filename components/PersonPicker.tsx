'use client';
import { useApi } from '@/lib/client';
import type { FamilyMember, Me, Person } from '@/lib/types';
import { Avatar } from './people';

/** The patient first, then everyone they look after. */
export function usePeople(): Person[] {
  const me = useApi<Me>('/me'), family = useApi<FamilyMember[]>('/family');
  return me.data ? [me.data, ...(family.data ?? [])] : [];
}
/** Whose records these are. It only shows once there is someone else to pick. */
export function PersonPicker({ people, value, onChange, label = 'Who is this for?' }: { people: Person[]; value: string | null; onChange: (id: string) => void; label?: string }) {
  if (people.length < 2) return null;
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">{people.map((person, i) => (
      <button key={person.id} type="button" className="pick flex items-center gap-2 !rounded-full !py-1 !pl-1 !pr-4" aria-pressed={(value || people[0].id) === person.id} onClick={() => onChange(person.id)}><span aria-hidden="true"><Avatar person={person} size={36} /></span>{i ? person.first : 'You'}</button>))}</div>
  );
}
