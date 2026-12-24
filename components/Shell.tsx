'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, useApi } from '@/lib/client';
import type { Look } from '@/lib/settings';
import type { Me, Notice } from '@/lib/types';
import { Icon, Logo, type IconName } from './icons';
import { Avatar } from './people';
import { ApplyLook } from './theme';

const LINKS: Record<Me['role'], [string, IconName, string][]> = {
  patient: [['Home', 'home', '/patient/dashboard'], ['Doctors', 'search', '/patient/doctors'], ['Visits', 'calendar', '/patient/appointments'], ['Records', 'file', '/patient/records'], ['MedAI', 'chat', '/patient/ai']],
  doctor: [['Today', 'home', '/doctor/dashboard'], ['Schedule', 'calendar', '/doctor/schedule'], ['Patients', 'people', '/doctor/patients'], ['Requests', 'pill', '/doctor/requests']],
  admin: [['Doctors', 'people', '/admin/dashboard'], ['Licenses', 'file', '/admin/licenses']],
};
const MORE: Record<Me['role'], [string, IconName, string][]> = {
  patient: [['Family', 'people', '/patient/family'], ['Settings', 'gear', '/patient/settings']],
  doctor: [['Note templates', 'file', '/doctor/templates'], ['Settings', 'gear', '/doctor/settings']],
  admin: [['Settings', 'gear', '/admin/settings']],
};
/** Pages a doctor can use before they are approved. */
const BEFORE = ['/doctor/dashboard', '/doctor/schedule', '/doctor/settings'];
/** Loads the account again wherever it is shown. Called after a change, and when a notification arrives. */
export const refreshMe = () => window.dispatchEvent(new Event('linkod:me'));
export async function logOut() { await api('/auth/logout', 'POST').catch(() => {}); window.location.assign('/auth/login'); }

function useNotices() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [fresh, setFresh] = useState<Notice | null>(null);
  const known = useRef<Set<string> | null>(null);
  useEffect(() => {
    const source = new EventSource('/api/notifications/stream');
    source.onmessage = ({ data }) => {
      const list = JSON.parse(data) as Notice[];
      if (known.current) { const added = list.find(({ id }) => !known.current!.has(id)); if (added) { setFresh(added); refreshMe(); } }
      known.current = new Set([...(known.current ?? []), ...list.map(({ id }) => id)]);
      setNotices(list);
    };
    return () => source.close();
  }, []);
  useEffect(() => { if (!fresh) return; const timer = setTimeout(() => setFresh(null), 7000); return () => clearTimeout(timer); }, [fresh]);
  const read = (id?: string) => {
    setNotices((old) => (id ? old.filter((notice) => notice.id !== id) : [])); setFresh(null);
    api(`/notifications${id ? `/${id}` : ''}`, 'PATCH').catch(() => {});
  };
  return { notices, fresh, read, dismiss: () => setFresh(null) };
}

export function Shell({ role, look, approved = true, children }: { role: Me['role']; look: Look; approved?: boolean; children: React.ReactNode }) {
  const path = usePathname(), router = useRouter();
  const { data: me, reload } = useApi<Me>('/me');
  const { notices, fresh, read, dismiss } = useNotices();
  const [open, setOpen] = useState<'notices' | 'account' | null>(null);
  const tools = useRef<HTMLDivElement>(null);
  useEffect(() => { window.addEventListener('linkod:me', reload); return () => window.removeEventListener('linkod:me', reload); }, [reload]);
  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent) => { if (!tools.current?.contains(event.target as Node)) setOpen(null); };
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(null); };
    document.addEventListener('mousedown', away); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', key); };
  }, [open]);
  const inVisit = path.includes('/consultations/');
  const pop = 'absolute right-0 top-[calc(100%+10px)] z-30 rounded-2xl border border-line bg-card shadow-[0_18px_50px_-20px_rgba(11,31,75,.45)]';

  return (
    <>
      <ApplyLook look={look} />
      <a href="#main" className="btn btn-pri fixed left-4 top-3 z-50 -translate-y-24 focus:translate-y-0">Skip to content</a>
      {!inVisit && (
        <header className="no-print border-b border-line bg-card">
          <div className="wrap flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
            <Link href={`/${role}/dashboard`} className="flex min-h-11 items-center" aria-label="LinKod home"><Logo /></Link>
            <nav aria-label="Main" className="mainnav flex gap-1">
              {LINKS[role].filter(([, , href]) => approved || BEFORE.includes(href)).map(([label, icon, href]) => <Link key={href} href={href} className="navlink" aria-current={path.startsWith(href) ? 'page' : undefined} onClick={() => setOpen(null)}><Icon name={icon} size={20} />{label}</Link>)}
            </nav>
            <div ref={tools} className="relative flex items-center gap-2">
              <button type="button" className="icon-btn relative" aria-expanded={open === 'notices'} aria-label={notices.length ? `Notifications, ${notices.length} new` : 'Notifications'} onClick={() => setOpen(open === 'notices' ? null : 'notices')}>
                <Icon name="bell" />{notices.length > 0 && <span className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[0.8125rem] font-bold text-navy">{notices.length}</span>}
              </button>
              <button type="button" className="flex min-h-11 items-center gap-3 rounded-xl px-1 text-left hover:bg-wash" aria-expanded={open === 'account'} aria-label="Your account" onClick={() => setOpen(open === 'account' ? null : 'account')}>
                {me ? <Avatar person={me} size={44} doctor={role === 'doctor'} /> : <span className="h-11 w-11 rounded-full bg-wash" />}
                {me && <span className="hidden pr-2 leading-tight lg:block"><span className="block text-base font-bold">{role === 'doctor' ? `Dr. ${me.last}` : me.first}</span><span className="block text-[0.9375rem] text-mute">{{ doctor: 'Doctor', patient: 'Patient', admin: 'Admin' }[role]}</span></span>}
              </button>
              {open === 'notices' && (
                <section aria-label="Notifications" className={`${pop} w-[min(360px,calc(100vw-36px))] p-2`}>
                  <div className="flex min-h-11 items-center justify-between gap-3 px-3"><h2 className="text-xl">Notifications</h2>{notices.length > 0 && <button type="button" className="min-h-11 font-bold text-link underline" onClick={() => read()}>Mark all as read</button>}</div>
                  {notices.length === 0 && <p className="px-3 pb-3 text-mute">Nothing new.</p>}
                  <ul className="max-h-[60vh] overflow-auto">{notices.map((notice) => <li key={notice.id}><button type="button" onClick={() => { read(notice.id); if (notice.link) { setOpen(null); router.push(notice.link); } }} className="w-full rounded-xl px-3 py-2.5 text-left hover:bg-wash"><span className="block font-bold">{notice.title}</span><span className="block text-base">{notice.message}</span></button></li>)}</ul>
                </section>
              )}
              {open === 'account' && (
                <div className={`${pop} w-56 p-2`}>
                  {MORE[role].filter(([, , href]) => approved || BEFORE.includes(href)).map(([label, icon, href]) => <Link key={href} href={href} className="navlink" onClick={() => setOpen(null)}><Icon name={icon} size={20} />{label}</Link>)}
                  <button type="button" className="navlink w-full" onClick={logOut}><Icon name="out" size={20} />Log out</button>
                </div>
              )}
            </div>
          </div>
        </header>
      )}
      <main id="main">{children}</main>
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-5 z-40 flex justify-center sm:justify-end">
        {fresh && open !== 'notices' && <div className="on panel rise pointer-events-auto flex w-full max-w-sm items-start gap-3 !rounded-2xl p-4 shadow-xl"><div className="min-w-0 flex-1"><p className="font-bold">{fresh.title}</p><p className="text-base text-soft">{fresh.message}</p>{fresh.link && <Link href={fresh.link} className="link" onClick={() => read(fresh.id)}>Open it</Link>}</div><button type="button" className="icon-btn -m-2" aria-label="Close" onClick={dismiss}><Icon name="close" size={20} /></button></div>}
      </div>
    </>
  );
}
