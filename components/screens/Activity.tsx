'use client';
import Link from 'next/link';
import { Suspense } from 'react';
import { Icon } from '@/components/icons';
import { Avatar } from '@/components/people';
import { RecordTabs, useWho } from '@/components/RecordTabs';
import { Loading } from '@/components/ui';
import { useApi, useNow } from '@/lib/client';
import { clock, dayKey, relativeDay, timeText } from '@/lib/time';
import type { Opened, Person } from '@/lib/types';

const WHAT = { glance: 'saw the short summary before a visit', file: 'opened the whole file', document: 'opened a document' };
function List() {
  const now = useNow(), { query } = useWho(), { data, error, reload } = useApi<{ opened: Opened[]; doctors: Person[] }>(`/activity${query}`);
  const days = [...new Set(data?.opened.map(({ at }) => dayKey(at)))];
  return (
    <div className="wrap pb-16 pt-9"><RecordTabs title="file, and who opened it" on="/activity" />
      {!data || !now ? <Loading error={error} retry={reload} /> : <div className="mt-9 flex flex-wrap items-start gap-x-14 gap-y-10">
        <div className="min-w-0 flex-[999_1_min(100%,520px)]">{days.length ? days.map((day) => <section key={day} className="mb-9"><h2 className="sub">{relativeDay(day, now)}</h2><ul className="rows ruled">{data.opened.filter(({ at }) => dayKey(at) === day).map((item) => (
          <li key={item.id} className="flex gap-5"><b className="w-[84px] shrink-0 text-right">{timeText(clock(item.at))}</b><p className="min-w-0"><b>{item.doctor}</b> {WHAT[item.what]}{item.name && <>: {item.name}</>}{item.times > 1 && <span className="text-mute">. {item.times} times that hour</span>}</p></li>))}</ul></section>) : <><h2 className="sub">Nobody yet</h2><p className="ruled pt-4 text-mute">When a doctor opens this file or a document in it, the time and their name show up here.</p></>}</div>
        <aside className="soft min-w-0 flex-[1_1_330px] p-7"><h2 className="sub">Who can open it now</h2>{data.doctors.length ? <><p className="mt-2">Doctors with a visit here. Documents only open for them if you share them.</p><ul className="mt-5 grid gap-4">{data.doctors.map((doctor) => <li key={doctor.id} className="flex items-center gap-3.5"><Avatar person={doctor} size={48} doctor /><b>Dr. {doctor.first} {doctor.last}</b></li>)}</ul></> : <p className="mt-2">No doctor. That changes when a visit is booked.</p>}
          <p className="mt-6 flex gap-2.5 text-mute"><Icon name="lock" />LinKod’s admins can’t open health records.</p><Link href="/patient/settings/privacy" className="link mt-2">Change what doctors see</Link></aside></div>}
    </div>
  );
}
export const Activity = () => <Suspense fallback={<Loading />}><List /></Suspense>;
