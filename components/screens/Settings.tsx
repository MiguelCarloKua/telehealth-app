'use client';
import Link from 'next/link';
import { useState } from 'react';
import { BasicsForm } from '@/components/BasicsForm';
import { Icon } from '@/components/icons';
import { Account } from '@/components/settings/Account';
import { Appearance } from '@/components/settings/Appearance';
import { Notifications } from '@/components/settings/Notifications';
import { Part, type PageProps } from '@/components/settings/parts';
import { Practice } from '@/components/settings/Practice';
import { Privacy } from '@/components/settings/Privacy';
import { Reminders } from '@/components/settings/Reminders';
import { Security } from '@/components/settings/Security';
import { Loading, Saved } from '@/components/ui';
import { useApi } from '@/lib/client';
import { settingPages, type Section } from '@/lib/setting-pages';
import type { Role } from '@/lib/settings';
import type { Me } from '@/lib/types';

function Health({ me, reload }: PageProps) {
  const [saved, setSaved] = useState(false);
  return <><Part title="Health basics" about="Your doctors see these before you talk."><div onChange={() => setSaved(false)}><BasicsForm me={me} label="Save" saved={() => { setSaved(true); reload(); }} /></div><div className="mt-3 min-h-6"><Saved on={saved} /></div></Part>
    <Part title="Family" about="Each person you look after has their own health basics."><Link href="/patient/family" className="btn btn-sec">Go to family</Link></Part></>;
}
const PAGE: Record<Section, (props: PageProps) => React.ReactNode> = { account: Account, health: Health, practice: Practice, notifications: Notifications, reminders: Reminders, privacy: Privacy, security: Security, appearance: Appearance };

/** On a phone the list and each section are separate pages. On a wide screen they sit side by side. */
export function Settings({ role, section }: { role: Role; section: Section | null }) {
  const { data: me, error, reload } = useApi<Me>('/me');
  const pages = settingPages(role), open = section ?? pages[0].section, name = pages.find((page) => page.section === open)!.name;
  const Page = PAGE[open];
  return (
    <div className="wrap pb-16 pt-9">
      <h1 className={`title ${section ? 'max-lg:sr-only' : ''}`}>Settings</h1>
      {section && <Link href={`/${role}/settings`} className="link -mt-3 mb-2 gap-2 lg:!hidden"><Icon name="back" size={20} />All settings</Link>}
      <div className="mt-8 grid gap-x-16 max-lg:mt-4 lg:grid-cols-[290px_minmax(0,1fr)]">
        <nav aria-label="Settings" className={section ? 'max-lg:hidden' : ''}><ul className="grid gap-1 max-lg:gap-0">{pages.map((page) => (
          <li key={page.section}><Link href={`/${role}/settings/${page.section}`} aria-current={page.section === open ? 'page' : undefined} className={`flex items-center justify-between gap-3 py-3.5 max-lg:border-b max-lg:border-line lg:rounded-2xl lg:px-4 lg:py-2.5 lg:hover:bg-wash ${page.section === open ? 'lg:bg-wash' : ''}`}><span><b className="block text-lg leading-snug">{page.name}</b><span className="block text-base text-mute">{page.about}</span></span><span className="rotate-180 text-mute lg:hidden"><Icon name="back" size={20} /></span></Link></li>))}</ul></nav>
        <div className={`min-w-0 max-w-3xl ${section ? '' : 'max-lg:hidden'}`}><h2 className="sr-only">{name}</h2>{me ? <Page key={open} me={me} reload={reload} /> : <Loading error={error} retry={reload} />}</div>
      </div>
    </div>
  );
}
