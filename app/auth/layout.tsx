import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Logo } from '@/components/icons';
import { LIGAYA, MAGBANUA, Pair } from '@/components/people';
import { getSession } from '@/lib/server/session';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (session) redirect(`/${session.role}/dashboard`);
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="on flex flex-col gap-8 bg-[#1e40af] px-[clamp(18px,4vw,56px)] py-5 text-white lg:py-8">
        <Link href="/" aria-label="LinKod home" className="flex min-h-11 items-center self-start"><Logo light /></Link>
        <div className="my-auto hidden lg:block"><Pair patient={LIGAYA} doctor={MAGBANUA} size={150} /><p className="head mt-12 text-center text-4xl">Say what hurts.<br />See the right doctor.</p></div>
      </div>
      <main className="flex items-center px-[clamp(18px,4vw,64px)] py-10"><div className="mx-auto w-full max-w-xl">{children}</div></main>
    </div>
  );
}
