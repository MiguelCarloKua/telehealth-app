'use client';
import { ThemeProvider, useTheme } from 'next-themes';
import { useCallback, useEffect } from 'react';
import type { Look } from '@/lib/settings';

const KEY = 'linkod-look';
/** Runs before the page is drawn, so larger text never jumps in late. next-themes does the same for the colours. */
const EARLY = `try{var l=JSON.parse(localStorage.getItem('${KEY}')||'{}'),d=document.documentElement.dataset;if(l.text)d.text=l.text;if(l.motion)d.motion=l.motion}catch(e){}`;
export const Theme = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange><script dangerouslySetInnerHTML={{ __html: EARLY }} />{children}</ThemeProvider>
);
export function useLook() {
  const { setTheme } = useTheme();
  return useCallback((look: Look) => {
    const { dataset } = document.documentElement;
    dataset.text = look.text; dataset.motion = look.motion;
    setTheme(look.theme);
    try { localStorage.setItem(KEY, JSON.stringify({ text: look.text, motion: look.motion })); } catch { /* private window: it lasts until the page closes */ }
  }, [setTheme]);
}
/** Brings what this person chose on another device to this one. */
export function ApplyLook({ look }: { look: Look }) {
  const apply = useLook(), { theme, text, motion } = look;
  useEffect(() => { apply({ theme, text, motion }); }, [apply, theme, text, motion]);
  return null;
}
