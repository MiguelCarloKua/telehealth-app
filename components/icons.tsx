const PATHS = {
  search: <><circle cx="11" cy="11" r="7" /><path d="M16.5 16.5 21 21" /></>,
  video: <><rect x="2.5" y="6" width="13" height="12" rx="3" /><path d="m15.5 10.500 6-3.500v10l-6-3.500" /></>,
  chat: <path d="M4 5h16v11H10l-5 4v-4H4z" />,
  bell: <path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4" />,
  pin: <><path d="M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z" /><circle cx="12" cy="9.500" r="2.500" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.500" rx="3" /><path d="M3.500 10h17M8 3v4M16 3v4" /></>,
  file: <path d="M6 3h8l4 4v14H6zM9 12h6M9 16h6" />,
  home: <path d="M4 11 12 4l8 7v9h-5.500v-6h-5v6H4z" />,
  check: <path d="m5 12.500 4.500 4.500L19 7" />,
  send: <path d="M4 12h15M13 6l6 6-6 6" />,
  pill: <><rect x="2.500" y="8" width="19" height="8" rx="4" /><path d="M12 8v8" /></>,
  lock: <><rect x="4.500" y="10.500" width="15" height="10" rx="3" /><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3" /></>,
  eye: <><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z" /><circle cx="12" cy="12" r="3" /></>,
  clip: <path d="m20 11-8.500 8.500a5 5 0 0 1-7-7L13 4a3.300 3.300 0 0 1 4.700 4.700l-8.500 8.500a1.700 1.700 0 0 1-2.400-2.400L14.500 7" />,
  star: <path d="m12 3.500 2.600 5.500 6 .800-4.400 4.200 1.100 6L12 17l-5.300 3 1.100-6L3.400 9.800l6-.800z" />,
  print: <><path d="M7 8V3.500h10V8M7 17H4V8h16v9h-3" /><path d="M7 14h10v6.500H7z" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300l1.800 1.800M16.900 16.900l1.800 1.800M18.700 5.300l-1.800 1.800M7.100 16.900l-1.800 1.800" /></>,
  back: <path d="M20 12H5M11 6l-6 6 6 6" />,
  people: <><circle cx="9" cy="8" r="3.500" /><path d="M2.500 20c.500-4 3-6 6.500-6s6 2 6.500 6M15.500 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2 .800 3.200 2.700 3.500 5.500" /></>,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.200 2.200M16.200 16.200l2.200 2.200M18.400 5.600l-2.200 2.200M7.800 16.200l-2.200 2.200" /></>,
  out: <path d="M14 4H5v16h9M10 12h11M17 8l4 4-4 4" />,
};
export type IconName = keyof typeof PATHS;
export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{PATHS[name]}</svg>;
}
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="head flex items-center gap-2.5 text-[1.625rem] font-bold">
      <svg aria-hidden="true" width="34" height="34" viewBox="0 0 34 34" className={light ? 'text-[#8fb2ff]' : 'text-link'}>
        <path d="M9 9v10a6 6 0 0 0 6 6h9" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" /><circle cx="9" cy="8" r="6" fill="#ffbe2e" /><rect x="19" y="19" width="12" height="12" rx="3.500" fill="currentColor" />
      </svg>LinKod
    </span>
  );
}
