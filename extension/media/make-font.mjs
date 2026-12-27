/**
 * Writes ghost.woff, the one-glyph font behind `$(doppel-ghost)`: a status bar takes an icon only from a font.
 * Run after changing the shape: node extension/media/make-font.mjs
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CODE = 0xe001;
// From the 256 grid of public/favicon.svg to a 1000 unit em, y up.
const at = ([x, y]) => [Math.round((x - 62) * 6 + 104), Math.round((202 - y) * 6 - 100)];

// Part of a circle as quadratic curves, angles in degrees on screen (clockwise, 0 to the right).
const arc = (cx, cy, r, from, to) => {
  const n = Math.ceil(Math.abs(to - from) / 45), step = (to - from) / n, out = [];
  for (let i = 0; i < n; i++) {
    const p = (deg, d) => [cx + d * Math.cos((deg * Math.PI) / 180), cy + d * Math.sin((deg * Math.PI) / 180)];
    out.push([p(from + step * (i + 0.5), r / Math.cos((step * Math.PI) / 360)), false], [p(from + step * (i + 1), r), true]);
  }
  return out;
};
const body = [[[62, 118], true], ...arc(128, 118, 66, 180, 360), [[194, 180], true],
  ...arc(172, 180, 22, 0, 180), ...arc(128, 180, 22, 0, 180), ...arc(84, 180, 22, 0, 180)];
// The two eyes and the link between them: one hole, wound the other way.
const eyes = [[72, 99], [72, 125], [98, 125], [98, 116], [158, 116], [158, 125], [184, 125], [184, 99], [158, 99], [158, 108], [98, 108], [98, 99]].map((p) => [p, true]);
const contours = [body, eyes].map((c) => c.map(([p, on]) => [...at(p), on]));

const u16 = (...v) => { const b = Buffer.alloc(v.length * 2); v.forEach((x, i) => b.writeUInt16BE(x & 0xffff, i * 2)); return b; };
const u32 = (...v) => { const b = Buffer.alloc(v.length * 4); v.forEach((x, i) => b.writeUInt32BE(x >>> 0, i * 4)); return b; };
const pad = (b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
const sum = (b) => { const p = pad(b); let s = 0; for (let i = 0; i < p.length; i += 4) s = (s + p.readUInt32BE(i)) >>> 0; return s; };

const points = contours.flat();
const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
let end = -1, lx = 0, ly = 0;
const ends = contours.map((c) => (end += c.length));
const dx = points.map((p) => { const d = p[0] - lx; lx = p[0]; return d; });
const dy = points.map((p) => { const d = p[1] - ly; ly = p[1]; return d; });
const glyf = pad(Buffer.concat([u16(contours.length, ...box), u16(...ends), u16(0),
  Buffer.from(points.map((p) => (p[2] ? 1 : 0))), u16(...dx), u16(...dy)]));

const names = { 1: 'doppel-ghost', 2: 'Regular', 4: 'doppel-ghost', 6: 'doppel-ghost' };
let used = 0;
const strings = Object.entries(names).map(([id, s]) => { const b = Buffer.from(s, 'utf16le').swap16(); const r = { id: +id, b, offset: used }; used += b.length; return r; });
const tables = {
  'OS/2': Buffer.concat([u16(4, 1000, 400, 5, 0, 650, 600, 0, 75, 650, 600, 0, 350, 50, 300, 0), Buffer.alloc(10), u32(0, 0, 0, 0),
    Buffer.from('DPGT'), u16(0x40, CODE, CODE, 850, -150, 0, 850, 150), u32(1, 0), u16(500, 700, 0, 32, 1)]),
  cmap: Buffer.concat([u16(0, 1, 3, 1), u32(12), u16(4, 32, 0, 4, 4, 1, 0, CODE, 0xffff, 0, CODE, 0xffff, 1 - CODE, 1, 0, 0)]),
  glyf,
  head: Buffer.concat([u32(0x00010000, 0x00010000, 0, 0x5f0f3cf5), u16(3, 1000), u32(0, 0, 0, 0), u16(...box, 0, 8, 2, 0, 0)]),
  hhea: Buffer.concat([u32(0x00010000), u16(850, -150, 0, 1000, 0, 1000 - box[2], box[2], 1, 0, 0, 0, 0, 0, 0, 0, 2)]),
  hmtx: u16(1000, 0, 1000, box[0]),
  loca: u16(0, 0, glyf.length / 2),
  maxp: Buffer.concat([u32(0x00010000), u16(2, points.length, contours.length, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0)]),
  name: Buffer.concat([u16(0, strings.length, 6 + 12 * strings.length), ...strings.map((s) => u16(3, 1, 0x409, s.id, s.b.length, s.offset)), ...strings.map((s) => s.b)]),
  post: Buffer.concat([u32(0x00030000, 0), u16(-100, 50), u32(0, 0, 0, 0, 0)]),
};

const tags = Object.keys(tables).sort();
// The checksum of the whole font, as the plain (not packed) file would be laid out.
let offset = 12 + 16 * tags.length;
const dir = tags.map((t) => { const e = Buffer.concat([Buffer.from(t), u32(sum(tables[t]), offset, tables[t].length)]); offset += pad(tables[t]).length; return e; });
const sfnt = Buffer.concat([u32(0x00010000), u16(tags.length, 128, 3, tags.length * 16 - 128), ...dir, ...tags.map((t) => pad(tables[t]))]);
const checks = Object.fromEntries(tags.map((t) => [t, sum(tables[t])]));
tables.head.writeUInt32BE((0xb1b0afba - sum(sfnt)) >>> 0, 8);

// WOFF 1.0, tables stored as they are.
let place = 44 + 20 * tags.length;
const entries = tags.map((t) => { const e = Buffer.concat([Buffer.from(t), u32(place, tables[t].length, tables[t].length, checks[t])]); place += pad(tables[t]).length; return e; });
const woff = Buffer.concat([Buffer.from('wOFF'), u32(0x00010000, place), u16(tags.length, 0), u32(sfnt.length), u16(1, 0), u32(0, 0, 0, 0, 0),
  ...entries, ...tags.map((t) => pad(tables[t]))]);
writeFileSync(fileURLToPath(new URL('ghost.woff', import.meta.url)), woff);
console.log(`ghost.woff: ${woff.length} bytes`);
