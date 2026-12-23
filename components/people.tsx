import type { Face, Person } from '@/lib/types';

const HAIR = '#1b1720';
const FRONT = {
  short: 'M32 44c-3-16 5-24 18-24s21 7 18 24c-1-6-4-9-7-11-8 2-16 2-23 0-3 3-5 6-6 11z',
  bun: 'M32 46c-3-17 6-25 18-25s21 8 18 25c-2-9-8-14-18-14s-16 5-18 14z',
  side: 'M31 46c-4-19 8-27 20-27 13 0 20 9 18 26-2-6-4-9-7-11-9 1-18 0-23-4-3 5-6 9-8 16z',
  curly: 'M31 47c-6-4-4-12 0-14-1-8 6-12 11-10 4-5 12-5 16 0 6-1 11 4 10 10 5 3 5 10 1 14-2-9-8-13-19-13s-16 4-19 13z',
  long: 'M32 45c-1-15 7-22 18-22s19 7 18 22c-2-6-6-10-12-13-6 5-15 7-24 13z',
};
/** The drawn portrait on its own, with a clear background. */
export function Portrait({ face, doctor = false }: { face: Face; doctor?: boolean }) {
  return (
    <>
      {face.hair === 'long' && <path d="M28 78c-3-20-3-36 3-46 5-8 12-12 19-12s14 4 19 12c6 10 6 26 3 46z" fill={HAIR} />}
      {face.hair === 'bun' && <circle cx="50" cy="15" r="8" fill={HAIR} />}
      <path d="M12 100c2-21 16-29 38-29s36 8 38 29z" fill={doctor ? '#fff' : face.shirt} />
      {doctor && <path d="M40 71l10 18 10-18z" fill={face.shirt} />}
      <path d="M43 58h14v13c-3 6-11 6-14 0z" fill={face.skin} /><ellipse cx="50" cy="46" rx="17" ry="20" fill={face.skin} />
      <path d={FRONT[face.hair] ?? FRONT.short} fill={HAIR} />
      <g className="blink"><circle cx="43.500" cy="47" r="1.800" fill={HAIR} /><circle cx="56.500" cy="47" r="1.800" fill={HAIR} /></g>
      <path d="M44 56q6 5 12 0" fill="none" stroke={HAIR} strokeWidth="1.700" strokeLinecap="round" />
      {face.glasses && <g fill="none" stroke={HAIR} strokeWidth="1.700"><circle cx="43" cy="47" r="5.500" /><circle cx="57" cy="47" r="5.500" /><path d="M48.500 47h3" /></g>}
    </>
  );
}
/** Doctors are rounded squares and patients are circles, everywhere in the app. */
export function Avatar({ person, size = 48, doctor = false }: { person: Pick<Person, 'first' | 'last' | 'image' | 'face'>; size?: number; doctor?: boolean }) {
  const name = `${doctor ? 'Dr. ' : ''}${person.first} ${person.last}`;
  const box = { width: size, height: size, borderRadius: doctor ? '26%' : '50%' };
  // eslint-disable-next-line @next/next/no-img-element -- an uploaded picture stored as data, which next/image can't shrink
  if (person.image) return <img src={person.image} alt={name} style={box} className="shrink-0 object-cover" />;
  if (person.face) return <svg role="img" aria-label={name} viewBox="0 0 100 100" style={{ ...box, background: person.face.bg }} className="block shrink-0"><Portrait face={person.face} doctor={doctor} /></svg>;
  return <span role="img" aria-label={name} style={{ ...box, fontSize: size * 0.38 }} className={`head grid shrink-0 place-items-center text-navy ${doctor ? 'bg-[#bcd2ff]' : 'bg-gold'}`}>{person.first[0]}{person.last[0]}</span>;
}
/** The line that joins a patient and a doctor. */
export function Pair({ patient, doctor, size = 84, labels, joined = true }: { patient: Person; doctor: Person; size?: number; labels?: [string, string]; joined?: boolean }) {
  return (
    <div className="flex items-start justify-center">
      <div className="z-10 shrink-0 text-center" style={{ width: size }}><Avatar person={patient} size={size} />{labels && <p className="mt-2.5 font-bold">{labels[0]}</p>}</div>
      <div className="line-draw h-2" style={{ width: size * 0.7, maxWidth: `max(24px, calc(100vw - 100px - ${size * 2}px))`, marginTop: size / 2 - 4, marginInline: -4, background: joined ? 'var(--gold)' : '#2b4688' }} />
      <div className="z-10 shrink-0 text-center" style={{ width: size }}><Avatar person={doctor} size={size} doctor />{labels && <p className="-mx-6 mt-2.5 font-bold">{labels[1]}</p>}</div>
    </div>
  );
}
const face = (hair: Face['hair'], skin: string, bg: string, shirt: string, glasses = false): Face => ({ hair, skin, bg, shirt, glasses });
const made = (first: string, last: string, look: Face): Person => ({ id: last, first, last, image: null, face: look });
/** Made-up people for the landing page. */
export const LIGAYA = made('Ligaya', 'Manalastas', face('long', '#D9A06F', '#FFBE2E', '#C2410C'));
export const MAGBANUA = made('Bayani', 'Magbanua', face('side', '#C98F5E', '#BCD2FF', '#1E40AF', true));
export const DAY: [string, Person][] = [
  ['9:00', made('Ramil', 'Tagumpay', face('short', '#C48A58', '#FFE1A3', '#334155'))], ['10:00', LIGAYA],
  ['1:00', made('Belinda', 'Maralit', face('bun', '#D9A06F', '#FFE1A3', '#9D174D'))], ['2:30', made('Junjun', 'Bulaklak', face('curly', '#B97F50', '#FFE1A3', '#166534'))],
];
