'use client';
import { ApiError } from './client';
import { MAX_FILE } from './files';

/**
 * Photos are redrawn in the browser before they are sent. That makes them small enough,
 * and leaves out the place and time a phone writes into every picture.
 */
async function redraw(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) return file;
  const picture = await createImageBitmap(file).catch(() => { throw new ApiError(0, 'We couldn’t open that picture. Try a JPG or PNG.'); });
  const scale = Math.min(1, 2000 / Math.max(picture.width, picture.height)), canvas = document.createElement('canvas');
  canvas.width = Math.round(picture.width * scale); canvas.height = Math.round(picture.height * scale);
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#fff'; pen.fillRect(0, 0, canvas.width, canvas.height); pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.86));
  if (!blob) throw new ApiError(0, 'We couldn’t open that picture. Try another one.');
  return new File([blob], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' });
}
export async function sendFile<T>(path: string, file: File, fields: Record<string, string> = {}): Promise<T> {
  const ready = await redraw(file);
  if (ready.size > MAX_FILE) throw new ApiError(0, 'That file is over 4 MB. Take a smaller photo, or split the PDF.');
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => form.append(key, value));
  form.append('file', ready);
  const response = await fetch(`/api${path}`, { method: 'POST', body: form }).catch(() => null);
  const data = await response?.json().catch(() => null);
  if (!response) throw new ApiError(0, 'We couldn’t reach LinKod. Check your connection and try again.');
  if (response.status === 401) window.location.assign('/auth/login');
  if (!response.ok) throw new ApiError(response.status, data?.error ?? 'The file didn’t get through. Please try again.');
  return data as T;
}
/** Asks for a file with a password, then saves it on this device. */
export async function saveDownload(path: string, body: unknown, name: string) {
  const response = await fetch(`/api${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
  if (!response) throw new ApiError(0, 'We couldn’t reach LinKod. Check your connection and try again.');
  if (!response.ok) throw new ApiError(response.status, (await response.json().catch(() => null))?.error ?? 'The download failed. Please try again.');
  const url = URL.createObjectURL(await response.blob()), link = document.createElement('a');
  link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
