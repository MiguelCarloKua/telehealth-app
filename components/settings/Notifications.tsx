'use client';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { KINDS, type Channels, type KindInfo } from '@/lib/settings';
import { Part, useInstant, type PageProps } from './parts';

function Line({ info, start, email }: { info: KindInfo; start: Channels; email: boolean }) {
  const { now, change, note } = useInstant(start, (value) => ({ notify: { [info.kind]: info.fixed ? { email: value.email } : value } }));
  const locked = info.kind === 'security';
  const box = (channel: keyof Channels, name: string, fixed: boolean) => (
    <label className="flex min-h-11 w-22 items-center gap-2.5"><input type="checkbox" className="check" aria-label={`${info.label}: ${name}`} checked={now[channel]} disabled={fixed} onChange={(e) => change({ ...now, [channel]: e.target.checked })} />{name}</label>
  );
  return <li className="flex flex-wrap items-center gap-x-8 gap-y-1"><div className="min-w-0 flex-[1_1_16rem]"><h3 className="font-bold">{info.label}</h3><p className="text-base text-mute">{info.about}</p></div><div className="flex gap-2">{box('app', 'App', !!info.fixed)}{box('email', 'Email', locked || !email)}</div><div className="w-full [&>div]:mt-0 [&>div]:min-h-0">{note}</div></li>;
}
export function Notifications({ me }: PageProps) {
  const email = me.mailWorks && me.emailConfirmed;
  return (
    <Part title="What reaches you" about="Each choice saves when you tap it.">
      {!me.mailWorks ? <p className="soft mb-4 flex gap-3 p-5"><Icon name="bell" /><span>This server can’t send email yet, so everything stays in LinKod.</span></p>
        : !me.emailConfirmed && <p className="soft mb-4 p-5"><b>Confirm your email to get messages there.</b> Do it in <Link href={`/${me.role}/settings/account`} className="font-bold text-link underline">your details</Link>.</p>}
      <ul className="rows ruled !mt-0">{KINDS[me.role].map((info) => <Line key={info.kind} info={info} start={me.settings.notify[info.kind] ?? info.start} email={email} />)}</ul>
    </Part>
  );
}
