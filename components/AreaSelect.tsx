'use client';
import { AREAS } from '@/lib/areas';

const CITIES = [...new Set(AREAS.map(({ city }) => city))];
export function AreaSelect({ id, value, onChange }: { id: string; value: string | null; onChange: (area: string) => void }) {
  return (
    <select id={id} className="field" value={value ?? ''} onChange={(e) => e.target.value && onChange(e.target.value)}>
      <option value="" disabled>Choose the closest one</option>
      {CITIES.map((city) => <optgroup key={city} label={city}>{AREAS.filter((area) => area.city === city).map(({ name }) => <option key={name}>{name}</option>)}</optgroup>)}
    </select>
  );
}
