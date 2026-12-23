'use client';
import { useId, useState } from 'react';
import { Problem } from './ui';

/** Shrinks the picture in the browser, so big phone photos work and pages stay fast. */
async function shrink(file: File) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height), canvas = document.createElement('canvas');
  canvas.width = canvas.height = 320;
  canvas.getContext('2d')!.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 320, 320);
  return canvas.toDataURL('image/jpeg', 0.85);
}
export function PictureInput({ preview, has, onChange }: { preview: React.ReactNode; has: boolean; onChange: (image: string | null) => void }) {
  const id = useId();
  const [error, setError] = useState('');
  const pick = async (file?: File) => {
    if (!file) return;
    try { onChange(await shrink(file)); setError(''); } catch { setError('We couldn’t open that picture. Try a JPG or PNG.'); }
  };
  return (
    <div className="flex flex-wrap items-center gap-4">{preview}
      <div><div className="flex flex-wrap gap-2">
        <label htmlFor={id} className="btn btn-sec cursor-pointer has-focus-visible:outline-3">{has ? 'Change picture' : 'Add a picture'}<input id={id} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} /></label>
        {has && <button type="button" className="btn text-link underline" onClick={() => onChange(null)}>Remove</button>}
      </div><Problem>{error}</Problem></div>
    </div>
  );
}
