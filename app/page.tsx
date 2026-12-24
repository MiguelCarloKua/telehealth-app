import Link from 'next/link';
import { Icon, Logo } from '@/components/icons';
import { Avatar, DAY, LIGAYA, MAGBANUA, Portrait } from '@/components/people';

const REASONS = ['Treats headache and fever', '1.2 km from you, in Grace Park', 'Free tomorrow at 10:00 AM'];
const STEPS = [
  { title: 'Tell MedAI what you feel', text: 'Type it the way you’d say it. If it sounds urgent, MedAI tells you to get care now instead of booking.', picture: (
    <div className="soft p-[clamp(18px,2.5vw,30px)]"><p className="mb-2 font-bold">What do you feel?</p><p className="rounded-2xl border-2 border-edge bg-card px-4 py-3.5 text-xl">Persistent headache and slight fever</p><p className="mt-3 text-base text-mute">MedAI suggests who to see. It can’t diagnose.</p></div>) },
  { title: 'See who, and why', text: 'You get a doctor who treats it, how far they are from your area, and when they’re free.', picture: (
    <div className="rounded-3xl border-3 border-blue bg-card p-[clamp(18px,2.5vw,28px)]"><div className="flex items-center gap-4"><Avatar person={MAGBANUA} size={80} doctor /><div><p className="head text-2xl">Dr. Bayani Magbanua</p><p>Family Medicine, 9 years</p></div></div>
      <ul className="mt-4 grid gap-2">{REASONS.map((reason) => <li key={reason} className="flex gap-2.5"><span className="mt-0.5 text-link"><Icon name="check" /></span>{reason}</li>)}</ul></div>) },
  { title: 'Meet by video or chat', text: 'Afterwards, the doctor’s notes, prescription and follow-up come as one summary.', picture: (
    <div className="panel p-[clamp(20px,3vw,34px)]"><div className="flex items-center"><Avatar person={LIGAYA} size={76} /><span className="-mx-1 h-2 w-12 bg-gold" /><Avatar person={MAGBANUA} size={76} doctor /></div><p className="mt-4 font-semibold text-gold">Your next visit</p><p className="head text-3xl">Tomorrow at 10:00 AM</p></div>) },
];

export default function Landing() {
  return (
    <>
      <div className="on overflow-hidden bg-[#1e40af] text-white">
        <header className="wrap flex items-center justify-between gap-4 py-4"><Logo light /><Link href="/auth/login" className="btn btn-sec !border-white/60">Log in</Link></header>
        <div className="wrap grid items-end gap-x-12 pt-[clamp(28px,5vw,70px)] md:grid-cols-[minmax(0,4fr)_minmax(0,5fr)]">
          <h1 className="text-[clamp(2.75rem,8.2vw,7.25rem)] font-bold leading-[.98] tracking-[-.02em] md:col-span-2">Say what hurts. <span className="block">See the right doctor.</span></h1>
          <div className="pb-12 pt-8"><p className="max-w-[26em] text-xl">LinKod finds a doctor near you who treats what you’re feeling, books the visit, and keeps what the doctor wrote.</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/auth/register" className="btn btn-go">Find a doctor</Link><a href="#how" className="btn btn-sec !border-white/60">See how it matches you</a></div></div>
          <svg role="img" aria-label="A patient and a doctor joined by a line" viewBox="0 8 210 92" className="mt-8 block w-full self-end">
            <rect className="line-draw" x="70" y="88" width="70" height="5" fill="#ffbe2e" style={{ transformBox: 'fill-box' }} />
            <Portrait face={LIGAYA.face!} /><g transform="translate(110 0)"><Portrait face={MAGBANUA.face!} doctor /></g>
          </svg>
        </div>
      </div>
      <main id="how" className="wrap py-[clamp(56px,8vw,104px)]">
        <h2 className="title mb-12">From symptom to visit</h2>
        <ol>{STEPS.map(({ title, text, picture }, i) => (
          <li key={title} className="flex gap-[clamp(16px,3vw,44px)]">
            <div className="relative w-14 shrink-0"><span className={`absolute left-6 top-0 w-2 bg-[#1e40af] dark:bg-rim ${i === 2 ? 'h-7' : 'bottom-0'}`} /><span className={`head relative grid h-14 w-14 place-items-center rounded-2xl text-2xl font-bold ${i ? 'bg-[#1e40af] text-white' : 'bg-gold text-navy'}`}>{i + 1}</span></div>
            <div className={`grid min-w-0 flex-1 gap-x-14 gap-y-6 md:grid-cols-[minmax(0,4fr)_minmax(0,5fr)] ${i === 2 ? '' : 'pb-[clamp(48px,7vw,88px)]'}`}><div><h3 className="head mb-2.5 mt-1.5 text-[clamp(1.75rem,3vw,2.375rem)] font-semibold">{title}</h3><p className="text-[1.1875rem] text-mute">{text}</p></div>{picture}</div>
          </li>))}</ol>
      </main>
      <section className="on bg-navy text-white"><div className="wrap grid items-center gap-x-16 gap-y-10 py-[clamp(56px,7vw,96px)] md:grid-cols-2">
        <div><h2 className="title">For doctors, the whole day on one line</h2><p className="mb-6 mt-4 max-w-[30em] text-soft">See who’s next and why they’re coming. Call, chat, write and prescribe without leaving the visit.</p><Link href="/auth/register" className="btn btn-go">Join as a doctor</Link></div>
        <ol>{DAY.map(([time, person], i) => <li key={time} className={`flex items-center gap-4 py-2.5 ${i === 1 ? 'font-bold' : ''}`}><b className="w-14 text-right">{time}</b><span className={`h-5 w-5 rounded-[7px] ${i === 1 ? 'bg-gold' : 'bg-rim'}`} /><Avatar person={person} size={48} />{person.first} {person.last}</li>)}</ol>
      </div></section>
      <footer className="wrap py-7 text-mute">LinKod is a portfolio project, not a medical service. The people shown are made up.</footer>
    </>
  );
}
