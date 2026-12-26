/**
 * The weapon that falls from the sky: a ghost's own, drawn anew at any size and made of something else (looks.ts). Only
 * drawing. `k` counts seconds from the moment it lands.
 */
import { ARM } from './arms';
import { brush, ell, INKLINE, type Brush, type Ctx, type P } from './brush';
import type { ArmKey } from './classes';
import type { Style } from './looks';
import { bar, bits, clamp, dot, faded, range, some, STUFF } from './stuff';

const sheet = (w: number, h: number): [HTMLCanvasElement, Ctx] => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext('2d', { willReadFrequently: true })!]; };
const SHOTS: ArmKey[] = ['short', 'long', 'cross'], UPRIGHT: ArmKey[] = ['fists', 'shuriken', 'book', 'lute', 'drum', 'censer', 'sphere'];
/** A bow rains its arrows, a fist is drawn from the front; all others are the weapon itself. */
function shape(b: Brush, arm: ArmKey, tier: number): void {
  const s = STUFF[tier]!;
  if (SHOTS.includes(arm)) { b.line([0, -13], [0, 8], 1.9, INKLINE); b.line([0, -13], [0, 8], 1.1, s.h); b.line([-0.3, -12], [-0.3, 7], 0.34, s.k); for (const d of [-1, 1]) for (const n of [0, 1, 2]) b.shape([[d * 0.6, -13 + n * 2.2], [d * 3.4, -15 + n * 2.2], [d * 3.4, -13.4 + n * 2.2], [d * 0.6, -11 + n * 2.2]], n % 2 ? '#fff8e4' : s.g); b.shape([[-3.4, 6], [0, 7.6], [3.4, 6], [0, 14.6]], s.m); b.poly([[0, 7.6], [3.2, 6.3], [0, 14.2]], s.d); b.line([-1.6, 7.6], [-0.2, 12.4], 0.4, s.l); return; }
  if (arm === 'fists') {
    b.shape([[-3.6, -14], [3.6, -14], [4.6, -5], [-4.6, -5]], '#c23a35'); b.poly([[1.6, -14], [3.6, -14], [4.6, -5], [2, -5]], '#8f2430'); for (const c of [-12.6, -10.2, -7.8]) b.line([-3.5, c], [3.8, c + 1.2], 0.8, '#ff8a7a'); b.shape([[-5.4, -6.6], [5.4, -6.6], [5.8, -4], [-5.8, -4]], s.m); b.line([-4.8, -5.8], [2, -5.8], 0.6, s.l);
    b.oval(0, 0.6, 8.5, 5.9, INKLINE); b.oval(0, 0.6, 7.9, 5.3, '#e8c48a'); b.oval(-1.2, 0, 6.5, 4.4, '#ffe9bc');
    for (const [i, x] of [-5.7, -1.9, 1.9, 5.7].entries()) { b.oval(x, 5.4, 2.5, 3.5, INKLINE); b.oval(x, 5.4, 1.95, 2.95, i > 2 ? '#e8c48a' : '#ffe9bc'); b.oval(x - 0.5, 6.4, 0.9, 1.2, i > 2 ? '#fff0cc' : '#ffffff'); }
    b.line([-7, -0.6], [1.4, 1.6], 4, INKLINE); b.line([-6.8, -0.6], [1.3, 1.6], 2.9, '#fff6da'); b.line([-6, -1.2], [-0.6, 0.2], 0.6, '#ffffff'); return;
  }
  ARM[arm].draw(b, tier, 0, 0);
}
const turned = (r: number, x0: number, y0: number, dx: number, dy: number) => ([a, c]: P): P => { const x = a - x0, y = c - y0; return [dx + x * Math.cos(r) - y * Math.sin(r), dy + x * Math.sin(r) + y * Math.cos(r)]; };
const box = (c: HTMLCanvasElement): [number, number, number, number] => { const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let l = c.width, t = c.height, r = 0, u = 0; for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) if (d[(j * c.width + i) * 4 + 3]! > 40) { l = Math.min(l, i); r = Math.max(r, i); t = Math.min(t, j); u = Math.max(u, j); } return [l, t, r, u]; };
const hex = (c: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as [number, number, number];
const made = new Map<string, HTMLCanvasElement>(), PAD = 9;
/** The weapon in one look, `tall` pixels high, leaning by `lean`. */
export function skyWeapon(arm: ArmKey, tier: number, style: Style, tall: number, lean: number): HTMLCanvasElement {
  const key = `${arm} ${tier} ${style} ${tall} ${lean}`, had = made.get(key); if (had) return had;
  const own = SHOTS.includes(arm) || arm === 'fists', r = (own || UPRIGHT.includes(arm) ? 0 : arm === 'flute' ? Math.PI / 2 : Math.PI) + lean, at = own ? turned(r, 0, 0, 40, 40) : turned(r, 29, 16, 40, 40);
  const [c0, x0] = sheet(240, 240); shape(brush(x0, 3, at), arm, tier); const [l, t, rr, u] = box(c0), s = Math.min((tall * 3) / (u - t + 1), (tall * 0.95 * 3) / (rr - l + 1)), w = Math.ceil(((rr - l + 1) / 3) * s) + PAD * 2, h = Math.ceil(((u - t + 1) / 3) * s) + PAD * 2;
  const [c, x] = sheet(w, h); shape(brush(x, s, (p) => { const [a, d] = at(p); return [a - l / 3 + PAD / s, d - t / 3 + PAD / s]; }), arm, tier);
  const im = x.getImageData(0, 0, w, h), d = im.data, src = d.slice(), n = w * h, IN = new Float32Array(n), OUT = new Float32Array(n);
  for (let i = 0; i < n; i++) { const on = src[i * 4 + 3]! > 120; IN[i] = on ? 99 : 0; OUT[i] = on ? 0 : 99; }
  for (const f of [IN, OUT]) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; if (f === IN && (!i || !j || i === w - 1 || j === h - 1)) f[k] = 0; if (i) f[k] = Math.min(f[k]!, f[k - 1]! + 1); if (j) f[k] = Math.min(f[k]!, f[k - w]! + 1); if (i && j) f[k] = Math.min(f[k]!, f[k - w - 1]! + 1.4); if (j && i < w - 1) f[k] = Math.min(f[k]!, f[k - w + 1]! + 1.4); } for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const k = j * w + i; if (i < w - 1) f[k] = Math.min(f[k]!, f[k + 1]! + 1); if (j < h - 1) f[k] = Math.min(f[k]!, f[k + w]! + 1); if (i < w - 1 && j < h - 1) f[k] = Math.min(f[k]!, f[k + w + 1]! + 1.4); if (i && j < h - 1) f[k] = Math.min(f[k]!, f[k + w - 1]! + 1.4); } }
  const big = tall > 100, cell = big ? 17 : 8, seed = (gx: number, gy: number): P => [(gx + 0.15 + some(gx * 7 + gy * 13) * 0.7) * cell, (gy + 0.15 + some(gx * 5 + gy * 17 + 3) * 0.7) * cell * 1.3];
  /** The nearest facet, and how close its border is. */
  const facet = (i: number, j: number): [number, number] => { const a = Math.floor(i / cell), b = Math.floor(j / (cell * 1.3)); let one = 1e9, two = 1e9, id = 0; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const [sx, sy] = seed(a + p, b + q), v = Math.hypot(sx - i, sy - j); if (v < one) { two = one; one = v; id = (a + p) * 31 + (b + q) * 57; } else if (v < two) two = v; } return [id, two - one]; };
  const set = (k: number, col: string, a: number): void => { const [p, q, v] = hex(col); d[k * 4] = p; d[k * 4 + 1] = q; d[k * 4 + 2] = v; d[k * 4 + 3] = a * 255; };
  const rim = big ? 1.5 : 1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i, v = IN[k]!, o = OUT[k]!, lum = (src[k * 4]! * 0.3 + src[k * 4 + 1]! * 0.59 + src[k * 4 + 2]! * 0.11) / 255, low = j / h, wild = some(i * 3.1 + j * 7.7);
    if (style === 'real') { if (!v) { if (o <= rim + 1) set(k, '#ffe9a0', 1); else if (o < 7 && wild > o / 7) set(k, '#ffd36b', 0.3); } }
    if (style === 'light') { if (v) set(k, v <= rim ? '#ffb02e' : v <= rim * 2.4 ? '#ffe08a' : lum < 0.24 ? '#ffd36b' : lum < 0.5 ? '#fff0b8' : '#ffffff', 1); else if (o < PAD) set(k, o < 3 ? '#ffd36b' : '#ffb02e', o < 3 ? 0.75 : ((PAD - o) / PAD) * 0.5); }
    if (style === 'spirit') { if (v) set(k, v <= rim ? '#f2f8ff' : lum < 0.24 ? '#4b5cc4' : lum < 0.5 ? '#7f9af0' : lum < 0.75 ? '#a9c8ff' : '#eaf4ff', (v <= rim ? 0.95 : 0.72) * (0.35 + 0.65 * clamp(low * 2.2))); else if (o < 6) set(k, '#8fb4ff', ((6 - o) / 6) * 0.35); }
    if (style === 'crystal') { if (v) { const [id, near] = facet(i, j), lit = some(id); set(k, v <= rim ? '#2f6f9c' : lum < 0.24 ? '#3f86b4' : v <= rim * 2 && some(id + 4) > 0.3 ? '#ffffff' : near < (big ? 1.3 : 1) ? '#f4fdff' : ['#5fb6de', '#8fe0ff', '#b9efff', '#dff8ff', '#6fa4e8'][Math.floor(lit * 5)]!, 1); } else if (o <= 1.5) set(k, INKLINE, 1); else if (o < 6) set(k, '#8fe0ff', ((6 - o) / 6) * 0.35); }
    if (style === 'lava') { if (v) { const [id, near] = facet(i, j), hot = low * 1.4 + some(id) * 0.5; set(k, lum < 0.24 && v > rim ? (hot > 0.9 ? '#ffe680' : '#ff7a2a') : near < (big ? 1.6 : 0.9) * (0.5 + hot) ? (hot > 1.2 ? '#fff0a0' : hot > 0.75 ? '#ffb02e' : '#ff5a2a') : v <= rim ? '#1c1018' : near < (big ? 3 : 1.6) * (0.5 + hot) ? '#a8301c' : wild > 0.8 ? '#5a4048' : some(id + 2) > 0.5 ? '#3f2c36' : '#33222c', 1); } else if (o < PAD) set(k, o < 2 ? '#ff7a2a' : '#ff5a2a', o < 2 ? 0.8 : ((PAD - o) / PAD) * 0.45); }
    if (style === 'stars') { if (v) set(k, v <= rim ? '#c9d6ff' : wild > (big ? 0.985 : 0.97) ? '#ffffff' : wild > 0.955 ? '#ffd36b' : Math.sin(i * 0.09 + j * 0.05) + Math.sin(j * 0.11 - i * 0.04) > 0.7 ? '#5a3a9a' : lum < 0.24 ? '#8f9cff' : lum < 0.6 ? '#241a5c' : '#33288a', v <= rim ? 1 : 0.95); else if (o < 7) set(k, '#8f88ff', ((7 - o) / 7) * 0.4); }
  }
  x.putImageData(im, 0, 0);
  if (style === 'stars') for (const i of range(big ? 9 : 3)) { let px = 0, py = 0; for (let q = 0; q < 60; q++) { px = Math.floor(some(i * 9 + q) * w); py = Math.floor(some(i * 5 + q * 3 + 1) * h); if (IN[py * w + px]! > (big ? 5 : 2)) break; } const z = big ? 4 : 2; x.fillStyle = '#fff'; x.fillRect(px - z, py, z * 2 + 1, 1); x.fillRect(px, py - z, 1, z * 2 + 1); if (big) x.fillRect(px - 1, py - 1, 3, 3); }
  if (made.size > 160) made.clear(); made.set(key, c); return c;
}

export const GLOW: Record<Style, string[]> = { real: ['#ffd36b', '#fff', '#6b5a48'], light: ['#fff', '#ffe08a', '#ffb02e'], spirit: ['#eaf4ff', '#a9c8ff', '#7f9af0'], crystal: ['#fff', '#8fe0ff', '#5fb6de'], lava: ['#ffe680', '#ff7a2a', '#c2331a'], stars: ['#fff', '#c9d6ff', '#ffd36b'] };
/** A thing from the sky that sticks in the ground at `x`, `y`. `k` counts from the moment it lands. */
export function fall(g: Ctx, arm: ArmKey, calm: boolean, style: Style, img: HTMLCanvasElement, x: number, y: number, k: number, stay: number, high: number, drop: number, lean: number, big: boolean): void {
  if (k < -drop || k > stay + 0.7) return; const q = clamp((k + drop) / drop), down = q * q, up = (1 - down) * high, w = img.width, h = img.height, dig = PAD + (UPRIGHT.includes(arm) || ['hammer', 'mace', 'staff', 'wand'].includes(arm) ? (arm === 'fists' && big ? -10 : 0) : big ? 10 : 5), px = Math.round(x - w / 2 + Math.tan(lean) * up), py = Math.round(y - h + dig - up), out = clamp((k - stay) / 0.7), cs = GLOW[style];
  if (q < 1 && !calm) { const n = big ? 26 : 9; for (const i of range(n)) { const v = some(i + x), tx = px + w * (0.25 + v * 0.5), s = 14 + some(i * 3 + x) * (big ? 90 : 40); faded(g, 0.5 * q, () => bar(g, [tx, py + PAD], [tx + Math.tan(lean) * s, py + PAD - s], (p) => (big ? 5 : 3) * (1 - p) + 1, cs[i % cs.length]!)); } }
  g.save(); g.beginPath(); g.rect(x - 1000, y - 1200, 2000, 1200 + (big ? 3 : 1)); g.clip();
  const all = 1 - out, lift = style === 'spirit' ? -out * (big ? 60 : 18) : 0;
  if (style === 'crystal' && k > stay) { const n = big ? 5 : 3, m = big ? 9 : 5; for (let r = 0; r < m; r++) for (let c = 0; c < n; c++) { const i = r * n + c, v = k - stay, a = (some(i) - 0.5) * (big ? 260 : 110), b = -40 - some(i + 9) * (big ? 170 : 70), tx = px + (w / n) * c + a * v, ty = py + (h / m) * r + b * v + 330 * v * v; faded(g, 1 - out * out, () => { g.save(); g.translate(Math.round(tx + w / n / 2), Math.round(ty + h / m / 2)); g.rotate((some(i + 4) - 0.5) * 7 * v); g.drawImage(img, (w / n) * c, (h / m) * r, w / n, h / m, -w / n / 2, -h / m / 2, w / n, h / m); g.restore(); }); } }
  else if ((style === 'light' || style === 'stars') && out > 0) { const step = big ? 6 : 4; for (let r = 0; r < h; r += step) { const go = clamp(out * 1.8 - (1 - r / h) * 0.8); if (go < 1) faded(g, 1 - go, () => g.drawImage(img, 0, r, w, step, px, py + r, w, step)); } }
  else faded(g, all, () => g.drawImage(img, px, Math.round(py + lift)));
  if (style === 'real' && k > 0.15 && k < 0.65) { const [t, tx] = sheet(w, h); tx.drawImage(img, 0, 0); tx.globalCompositeOperation = 'source-in'; const s = ((k - 0.15) / 0.5) * (w + h); tx.fillStyle = '#fff'; tx.beginPath(); tx.moveTo(s, 0); tx.lineTo(s + (big ? 20 : 8), 0); tx.lineTo(s + (big ? 20 : 8) - h, h); tx.lineTo(s - h, h); tx.fill(); faded(g, 0.8, () => g.drawImage(t, px, py)); }
  g.restore();
  if ((style === 'light' || style === 'stars') && out > 0) for (const i of range(big ? 46 : 9)) { const v = some(i + 3) * 0.8, z = clamp((out - v * 0.4) * 1.7); if (z <= 0) continue; const tx = px + PAD + some(i) * (w - PAD * 2) + Math.sin(z * 5 + i) * 8, ty = py + PAD + some(i + 7) * (h - PAD * 2) - z * (big ? 80 : 40); faded(g, (1 - z) * 1.6, () => { const c = cs[i % cs.length]!; if (style === 'stars') { const a = (big ? 4 : 2) * (1 - z * 0.5); g.fillStyle = c; g.fillRect(Math.round(tx - a), Math.round(ty), Math.round(a * 2 + 1), 1); g.fillRect(Math.round(tx), Math.round(ty - a), 1, Math.round(a * 2 + 1)); dot(g, tx, ty, 2, c); } else dot(g, tx, ty, big ? 4 : 3, c); }); }
  if (style === 'lava' && k > -drop && !calm) for (const i of range(big ? 22 : 4)) { const z = (k * 1.1 + some(i) + 5) % 1; faded(g, (1 - z) * all, () => dot(g, px + PAD + some(i + 5) * (w - PAD * 2) + Math.sin(z * 6 + i) * 5, py + h * (0.4 + some(i + 8) * 0.5) - z * 70, big ? 5 : 3, cs[i % 3]!)); }
  if (k > 0) bits(g, k, x, y, big ? 26 : 6, big ? 120 : 45, cs, big ? 7 : 4, y + 6);
}
/** The hand that holds the big spirit weapon. */
export function hand(g: Ctx, x: number, y: number, see: number): void { faded(g, see * 0.8, () => { const b = brush(g, 4, ([a, d]) => [x / 4 + a, y / 4 + d]); for (const [n, c] of [[2, '#8fb4ff'], [0, '#dfeaff']] as [number, string][]) { const e = n / 4; for (let i = 0; i < 9; i++) b.oval(3 + i * 0.5, -8 - i * 3, 5 - i * 0.24 + e, 2.6 + e, c); b.oval(0, 0, 8 + e, 5.4 + e, c); } b.oval(-1.6, -1.8, 4.4, 1.6, '#ffffff'); for (const i of range(4)) { b.oval(-5.4 + i * 3.6, 3, 2.1, 2.7, '#8fb4ff'); b.oval(-5.4 + i * 3.6, 2.8, 1.7, 2.3, '#f6faff'); } }); }
