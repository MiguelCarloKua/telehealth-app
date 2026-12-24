'use client';
import { useLook } from '@/components/theme';
import { Choices } from '@/components/ui';
import type { Look } from '@/lib/settings';
import { Part, useInstant, type PageProps } from './parts';

export function Appearance({ me }: PageProps) {
  const apply = useLook(), { now, change, note } = useInstant(me.settings.look, (look) => ({ look }));
  const set = (part: Partial<Look>) => { const next = { ...now, ...part }; apply(next); change(next); };
  return <>
    <Part title="Colors"><Choices label="Colors" options={[['light', 'Light'], ['dark', 'Dark'], ['system', 'Same as my device']]} value={now.theme} onChange={(theme) => set({ theme })} /></Part>
    <Part title="Text size"><Choices label="Text size" options={[['normal', 'Normal'], ['large', 'Large'], ['larger', 'Larger']]} value={now.text} onChange={(text) => set({ text })} /></Part>
    <Part title="Motion" about="Less motion stops lines from drawing and things from sliding in."><Choices label="Motion" options={[['normal', 'Same as my device'], ['less', 'Less motion']]} value={now.motion} onChange={(motion) => set({ motion })} /></Part>
    <p className="text-mute">These follow you to every device you log in on.</p>{note}
  </>;
}
