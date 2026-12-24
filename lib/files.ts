// Small enough for hosts that stop requests at 4.5 MB.
export const MAX_FILE = 4 * 1024 * 1024;
export type FileKind = 'pdf' | 'jpeg' | 'png' | 'webp';
export const FILE_TYPES: Record<FileKind, string> = { pdf: 'application/pdf', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/** What a file really is, from its first bytes. The name and the type a browser sends are never believed. */
export function fileKind(bytes: Uint8Array): FileKind | null {
  const starts = (sign: number[], from = 0) => sign.every((byte, i) => bytes[from + i] === byte);
  if (bytes.length < 12) return null;
  if (starts([0x25, 0x50, 0x44, 0x46, 0x2d])) return 'pdf';
  if (starts([0xff, 0xd8, 0xff])) return 'jpeg';
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  return starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8) ? 'webp' : null;
}
export const sizeText = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
