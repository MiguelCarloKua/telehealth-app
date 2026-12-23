'use client';
import { ThemeProvider, useTheme } from 'next-themes';
import { useNow } from '@/lib/client';

export const Theme = ({ children }: { children: React.ReactNode }) => <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>{children}</ThemeProvider>;

export function ThemeChoice() {
  const { theme, setTheme } = useTheme();
  const ready = useNow() !== null;
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Colors">
      {[['light', 'Light'], ['dark', 'Dark'], ['system', 'Same as my device']].map(([value, label]) =>
        <button key={value} type="button" className="pick px-5" aria-pressed={ready && theme === value} onClick={() => setTheme(value)}>{label}</button>)}
    </div>
  );
}
