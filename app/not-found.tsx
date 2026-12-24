import Link from 'next/link';
import { Logo } from '@/components/icons';
import { LIGAYA, MAGBANUA, Pair } from '@/components/people';

export const metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <main id="main" className="wrap grid min-h-dvh content-center gap-10 py-12">
      <Link href="/" aria-label="LinKod home" className="flex min-h-11 items-center justify-self-start"><Logo /></Link>
      <section className="on panel flex flex-wrap items-center gap-x-14 gap-y-10 p-[clamp(26px,4.5vw,56px)]">
        <div className="min-w-0 flex-[999_1_min(100%,440px)]">
          <h1 className="text-[clamp(2.25rem,4.6vw,3.75rem)] leading-none">We couldn’t find that page</h1>
          <p className="mt-5 max-w-[34em] text-xl text-soft">The address may be mistyped, or the page may have moved.</p>
          <Link href="/" className="btn btn-go mt-8">Go to the start page</Link>
        </div>
        <div className="mx-auto flex-[1_1_280px]"><Pair patient={LIGAYA} doctor={MAGBANUA} size={104} joined={false} /></div>
      </section>
    </main>
  );
}
