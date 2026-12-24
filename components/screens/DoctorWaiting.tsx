'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { DoctorDetails } from '@/components/DoctorDetails';
import { LIGAYA, Pair } from '@/components/people';
import { refreshMe } from '@/components/Shell';
import { Loading } from '@/components/ui';
import { useApi } from '@/lib/client';
import type { Me } from '@/lib/types';

/** Home for a doctor who is not approved. It opens the real home by itself once they are. */
export function DoctorWaiting() {
  const { data: me, error, reload } = useApi<Me>('/me', 10_000);
  const approved = me?.approval === 'approved';
  useEffect(() => { if (approved) window.location.reload(); }, [approved]);
  useEffect(() => { window.addEventListener('linkod:me', reload); return () => window.removeEventListener('linkod:me', reload); }, [reload]);
  if (!me || approved) return <Loading error={error} retry={reload} />;
  const declined = me.approval === 'declined';
  return (
    <div className="wrap grid gap-12 pb-16 pt-9 [&>*]:min-w-0">
      <section className="on panel flex flex-wrap items-center gap-x-14 gap-y-10 p-[clamp(26px,4.5vw,56px)]">
        <div className="min-w-0 flex-[999_1_min(100%,440px)]" role="status"><h1 className="text-[clamp(2.25rem,4.6vw,3.75rem)] leading-none">{declined ? 'You weren’t approved' : 'We’re checking your license'}</h1>
          {declined ? <>{me.approvalNote && <p className="mt-5 text-xl">“{me.approvalNote}”</p>}<p className="mt-4 max-w-[34em] text-xl text-soft">Patients can’t find or book you. Correct your details below and send them again.</p></>
            : <p className="mt-5 max-w-[34em] text-xl text-soft">Patients can find and book you once it’s approved. This page changes by itself when that happens.</p>}</div>
        <div className="mx-auto flex-[1_1_280px]"><Pair patient={LIGAYA} doctor={me} size={104} joined={false} /></div>
      </section>
      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] [&>*]:min-w-0">
        <section><h2 className="sub">What we check</h2><div className="ruled pt-5"><DoctorDetails key={me.approval} me={me} saved={refreshMe} /></div></section>
        <section className="soft self-start p-7"><h2 className="sub">Get ready to open</h2><p className="mt-2">{me.hours.length ? 'Your hours are saved. You can add your clinic area and what you treat.' : 'Set the hours you’re open, so patients can book you right away.'}</p>
          <div className="mt-5 flex flex-wrap gap-3"><Link href="/doctor/schedule" className="btn btn-sec">{me.hours.length ? 'Change my hours' : 'Set my hours'}</Link><Link href="/doctor/settings" className="btn btn-sec">Fill in my profile</Link></div></section>
      </div>
    </div>
  );
}
