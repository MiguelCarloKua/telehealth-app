import type { Metadata, Viewport } from 'next';
import { Atkinson_Hyperlegible_Next, Gabarito } from 'next/font/google';
import { Theme } from '@/components/theme';
import './globals.css';

const body = Atkinson_Hyperlegible_Next({ subsets: ['latin', 'latin-ext'], variable: '--font-body' });
const heading = Gabarito({ subsets: ['latin', 'latin-ext'], variable: '--font-heading' });

export const metadata: Metadata = {
  title: { default: 'LinKod: see the right doctor', template: '%s | LinKod' },
  description: 'Say what you feel, see a doctor near you who treats it, and keep what they wrote.',
};
export const viewport: Viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffffff' }, { media: '(prefers-color-scheme: dark)', color: '#071230' }] };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${body.variable} ${heading.variable}`}>
      <body className="min-h-screen antialiased"><Theme>{children}</Theme></body>
    </html>
  );
}
