// A plain ZIP file without compression, made one entry at a time so large documents never all sit in memory.
import { crc32 } from 'node:zlib';

export interface Entry { name: string; load: () => Promise<Buffer> }
export async function* zip(entries: Entry[], now = new Date()): AsyncGenerator<Uint8Array> {
  const time = (now.getUTCHours() << 11) | (now.getUTCMinutes() << 5), day = ((now.getUTCFullYear() - 1980) << 9) | ((now.getUTCMonth() + 1) << 5) | now.getUTCDate();
  const index: Buffer[] = []; let at = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8'), data = await entry.load(), shared = Buffer.alloc(26);
    // Version, UTF-8 names, no compression, time, day, checksum, both sizes, name length, no extras
    shared.writeUInt16LE(20, 0); shared.writeUInt16LE(0x0800, 2); shared.writeUInt16LE(time, 6); shared.writeUInt16LE(day, 8);
    shared.writeUInt32LE(crc32(data), 10); shared.writeUInt32LE(data.length, 14); shared.writeUInt32LE(data.length, 18); shared.writeUInt16LE(name.length, 22);
    const tail = Buffer.alloc(14); tail.writeUInt32LE(at, 10);
    index.push(Buffer.concat([Buffer.from([0x50, 0x4b, 1, 2, 20, 0]), shared, tail, name]));
    const head = Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), shared, name]);
    yield new Uint8Array(head); yield new Uint8Array(data);
    at += head.length + data.length;
  }
  const list = Buffer.concat(index), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(list.length, 12); end.writeUInt32LE(at, 16);
  yield new Uint8Array(list); yield new Uint8Array(end);
}
