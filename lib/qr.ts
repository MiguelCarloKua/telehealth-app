// Draws a QR code (byte mode, error level L, versions 1 to 10, ISO/IEC 18004), so the setup key for two-step login never leaves this site.
const DATA = [0, 19, 34, 55, 80, 108, 136, 156, 194, 232, 274], CHECK = [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18], BLOCKS = [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4];
const ALIGN = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

const EXP: number[] = [], LOG: number[] = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const times = (a: number, b: number) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
function checkBytes(data: number[], count: number) {
  let poly = [1];
  for (let i = 0; i < count; i++) poly = [...poly, 0].map((value, n) => value ^ (n ? times(poly[n - 1], EXP[i]) : 0));
  const rest = [...data, ...Array<number>(count).fill(0)];
  for (let i = 0; i < data.length; i++) { const lead = rest[i]; if (lead) poly.forEach((value, n) => { rest[i + n] ^= times(value, lead); }); }
  return rest.slice(data.length);
}
const bch = (value: number, poly: number, bits: number) => { let rest = value << bits; for (let i = 31 - Math.clz32(rest); i >= bits; i--) if (rest & (1 << i)) rest ^= poly << (i - bits); return (value << bits) | rest; };

/** Rows of dark (true) and light squares, without the quiet edge. */
export function qrCode(text: string): boolean[][] {
  const bytes = [...new TextEncoder().encode(text)];
  const version = DATA.findIndex((room, v) => v > 0 && bytes.length + (v > 9 ? 3 : 2) <= room);
  if (version < 1) throw new Error('Too long for a QR code');
  const bits: number[] = [], push = (value: number, count: number) => { for (let i = count - 1; i >= 0; i--) bits.push((value >> i) & 1); };
  push(4, 4); push(bytes.length, version > 9 ? 16 : 8); bytes.forEach((byte) => push(byte, 8)); push(0, Math.min(4, DATA[version] * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = Array.from({ length: bits.length / 8 }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((sum, bit) => sum * 2 + bit, 0));
  for (let i = 0; data.length < DATA[version]; i++) data.push(i % 2 ? 0x11 : 0xec);

  const count = BLOCKS[version], short = Math.floor(data.length / count), extra = data.length % count, blocks: number[][] = [];
  for (let i = 0, from = 0; i < count; i++) { const size = short + (i >= count - extra ? 1 : 0); blocks.push(data.slice(from, from + size)); from += size; }
  const checks = blocks.map((block) => checkBytes(block, CHECK[version])), out: number[] = [];
  for (let i = 0; i <= short; i++) blocks.forEach((block) => { if (i < block.length) out.push(block[i]); });
  for (let i = 0; i < CHECK[version]; i++) checks.forEach((block) => out.push(block[i]));

  const size = version * 4 + 17, grid: (boolean | null)[][] = Array.from({ length: size }, () => Array<boolean | null>(size).fill(null));
  const set = (row: number, col: number, dark: boolean) => { if (row >= 0 && col >= 0 && row < size && col < size) grid[row][col] = dark; };
  for (const [top, left] of [[0, 0], [0, size - 7], [size - 7, 0]]) for (let r = -1; r < 8; r++) for (let c = -1; c < 8; c++)
    set(top + r, left + c, r >= 0 && c >= 0 && r < 7 && c < 7 && (r === 0 || r === 6 || c === 0 || c === 6 || (r > 1 && r < 5 && c > 1 && c < 5)));
  for (const row of ALIGN[version]) for (const col of ALIGN[version]) if (grid[row][col] === null) for (let r = -2; r < 3; r++) for (let c = -2; c < 3; c++) set(row + r, col + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  for (let i = 8; i < size - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const format = bch(0b01000, 0x537, 10) ^ 0x5412; // level L with mask 0
  for (let i = 0; i < 15; i++) {
    const dark = ((format >> i) & 1) === 1;
    set(i < 6 ? i : i < 8 ? i + 1 : size - 15 + i, 8, dark); set(8, i < 8 ? size - 1 - i : i < 9 ? 7 : 14 - i, dark);
  }
  set(size - 8, 8, true);
  if (version > 6) { const info = bch(version, 0x1f25, 12); for (let i = 0; i < 18; i++) { const dark = ((info >> i) & 1) === 1, a = Math.floor(i / 3), b = size - 11 + (i % 3); set(a, b, dark); set(b, a, dark); } }

  let next = 0;
  for (let right = size - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right--;
    for (let i = 0; i < size; i++) { const row = up ? size - 1 - i : i; for (const col of [right, right - 1]) if (grid[row][col] === null) { const bit = next < out.length * 8 && ((out[next >> 3] >> (7 - (next & 7))) & 1) === 1; next++; grid[row][col] = bit !== ((row + col) % 2 === 0); } }
  }
  return grid as boolean[][];
}
