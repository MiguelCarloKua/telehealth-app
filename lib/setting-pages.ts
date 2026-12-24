import type { Role } from './settings.ts';

export type Section = 'account' | 'health' | 'practice' | 'notifications' | 'reminders' | 'privacy' | 'security' | 'appearance';
/** Name, and what is inside, in the order they are listed. */
const PAGES: Record<Section, [string, string]> = {
  account: ['Your details', 'Name, picture, phone and email'], health: ['Health basics', 'Height, weight, allergies and conditions'], practice: ['Your practice', 'Fee, languages, kinds of visit and breaks'],
  notifications: ['Notifications', 'What reaches you, and where'], reminders: ['Reminders', 'When we remind you'], privacy: ['Privacy and data', 'Who sees what, your data, and closing your account'],
  security: ['Password and login', 'Password, two-step login and devices'], appearance: ['Appearance', 'Colors, text size and motion'],
};
const OF: Record<Role, Section[]> = {
  patient: ['account', 'health', 'notifications', 'reminders', 'privacy', 'security', 'appearance'],
  doctor: ['account', 'practice', 'notifications', 'reminders', 'privacy', 'security', 'appearance'],
  admin: ['account', 'notifications', 'security', 'appearance'],
};
export const settingPages = (role: Role) => OF[role].map((section) => ({ section, name: section === 'account' && role === 'admin' ? 'Your email' : PAGES[section][0], about: section === 'account' && role === 'admin' ? 'The one you log in with' : section === 'reminders' && role === 'patient' ? 'Before visits, and times for medicines' : PAGES[section][1] }));
export const sectionOf = (role: Role, value: string) => OF[role].find((section) => section === value) ?? null;
