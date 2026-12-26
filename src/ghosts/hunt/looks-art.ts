/**
 * What the feats look like: those that are only seen (looks.ts), and the moment a feat of strength does something. Only
 * drawing. Times are seconds; `u` is how large the monster is drawn, 1 for the usual one on the big field.
 */
import { more } from './queue';
import { heartAt, tune } from './arms-new';
import { brush, ell, INKLINE, type Ctx, type P } from './brush';
import type { ArmKey, ClassKey } from './classes';
import type { Style } from './looks';
import { fall, GLOW, hand, skyWeapon } from './sky';
import { along, bar, bits, burst, clamp, cut, dot, ease, faded, range, ring, some } from './stuff';

/** The feet of the ghost and of the monster, and the edges of the picture. */
export type Stage = { g: Ctx; x: number; y: number; fx: number; fy: number; u: number; left: number; right: number; top: number; bottom: number; calm: boolean; clock: number; arm: ArmKey; tier: number; cls?: ClassKey };
/** Where a look takes the ghost: moved, seen, grown, and turned round. */
export type Moved = { dx: number; dy: number; see: number; grow: number; flip: boolean };
const HERE: Moved = { dx: 0, dy: 0, see: 1, grow: 1, flip: false };

// ---- what flies off and fades ----
type Bit = { x: number; y: number; vx: number; vy: number; g: number; age: number; life: number; s: number; c: string };
let flying: Bit[] = [];
const spark = (x: number, y: number, vx: number, vy: number, g: number, life: number, s: number, c: string): void => { if (flying.length < 420) flying.push({ x, y, vx, vy, g, age: 0, life, s, c }); };
const one = <T,>(l: T[]): T => l[Math.floor(Math.random() * l.length)]!, FIRES = ['#ffe680', '#ffb02e', '#ff7a2a', '#ff5a2a'];
export function drawSparks(g: Ctx, dt: number): void { flying = flying.filter((p) => (p.age += dt) < p.life); for (const p of flying) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; dot(g, p.x, p.y, Math.max(2, p.s * (1.2 - (p.age / p.life) * 0.8)), p.c); } }

// ---- the weapon ----
/** What the weapon looks shed at one point of it, or of what flies from it. */
export function shed(how: string, x: number, y: number): void {
  if (how === 'flame') spark(x, y, (Math.random() - 0.5) * 22, -30 - Math.random() * 50, -20, 0.3 + Math.random() * 0.35, 5, one(FIRES));
  if (how === 'frost') spark(x, y, (Math.random() - 0.5) * 30, 6 + Math.random() * 14, 50, 0.6 + Math.random() * 0.5, 4, one(['#ffffff', '#d5f4ff', '#8fe0ff']));
  if (how === 'shadow') spark(x, y, -10 - Math.random() * 20, (Math.random() - 0.5) * 16, 0, 0.35 + Math.random() * 0.3, 5, one(['#a987ff', '#7a55d0', '#4a2f8a']));
}
const where = new WeakMap<HTMLCanvasElement, P[]>();
/** The points of a ghost's picture that its weapon covers: where it differs from the same ghost without one. */
export function weaponOn(img: HTMLCanvasElement, bare: HTMLCanvasElement): P[] {
  const had = where.get(img); if (had) return had; const read = (c: HTMLCanvasElement): Uint8ClampedArray => c.getContext('2d')!.getImageData(0, 0, img.width, img.height).data, a = read(img), b = read(bare), out: P[] = [];
  for (let y = 1; y < img.height; y += 4) for (let x = 1; x < img.width; x += 4) { const i = (y * img.width + x) * 4; if (a[i + 3]! > 200 && (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 3] !== b[i + 3])) out.push([x, y]); }
  where.set(img, out); return out;
}
/** The weapon glows and sheds. `at` puts a point of the picture on the field; `swings` while it attacks. */
export function drawWeapon(s: Stage, how: string, l: P[], at: (p: P) => P, swings: boolean, still: boolean): void {
  if (!l.length) return; const now = Math.floor(s.clock * 8);
  const dark = how === 'shadow'; /* A shadow covers the whole weapon; fire and frost flicker on it */
  faded(s.g, dark ? 0.62 : 0.36, () => { for (const p of l) { const v = some(p[0] * 3 + p[1] + now); if (dark || v > 0.4) { const [x, y] = at(p); dot(s.g, x, y, 4, how === 'flame' ? '#ff7a2a' : dark ? (v > 0.86 ? '#a987ff' : '#2a1650') : '#bdf3ff'); } } });
  if (!s.calm && !still) for (let n = swings ? 6 : 1; n; n--) { const [x, y] = at(one(l)); shed(how, x, y); }
}
let sheet: Ctx | null = null;
/** What flies from the weapon sheds as well. `fx` draws it once more, small, to see where it is. */
export function trail(s: Stage, how: string, fx: (g: Ctx) => void): void {
  if (s.calm) return; const w = 160, h = 90, k = 0.25; if (!sheet) { const c = document.createElement('canvas'); c.width = w; c.height = h; sheet = c.getContext('2d', { willReadFrequently: true })!; }
  const x0 = Math.min(s.x, s.fx) - 60, y0 = s.fy - 270; sheet.setTransform(1, 0, 0, 1, 0, 0); sheet.globalAlpha = 1; sheet.clearRect(0, 0, w, h); sheet.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); fx(sheet);
  const d = sheet.getImageData(0, 0, w, h).data, on: number[] = []; for (let i = 0; i < w * h; i++) if (d[i * 4 + 3]! > 90) on.push(i); if (on.length) for (let n = 8; n; n--) { const i = one(on); shed(how, x0 + (i % w) / k, y0 + Math.floor(i / w) / k); }
}

// ---- the aura ----
const bolt = (g: Ctx, a: P, b: P, seed: number, w: number, c: string, wild = 26): void => { const n = 7, p = range(n + 1).map((i): P => [a[0] + ((b[0] - a[0]) * i) / n + (i && i < n ? (some(seed + i) - 0.5) * wild : 0), a[1] + ((b[1] - a[1]) * i) / n + (i && i < n ? (some(seed + i + 40) - 0.5) * wild * 0.5 : 0)]); for (const [s, k] of [[w * 2, c], [w, '#fff']] as [number, string][]) for (let i = 1; i <= n; i++) bar(g, p[i - 1]!, p[i]!, () => s, k); };
/** Round a ghost with its feet at x, y: what is behind it, and then what is before it. */
export function drawAura({ g, clock }: Stage, how: string, x: number, y: number, front: boolean): void {
  if (how === 'fire') {
    if (!front) for (const [c, k] of [['#2a7a98', 1], ['#7fe6d8', 0.74], ['#e6fffb', 0.42]] as [string, number][]) for (let i = -56; i <= 56; i += 4) { const w = i / 60, h = (1 - w * w) * (104 + Math.sin(clock * 7 + i * 0.16) * 14 + Math.sin(clock * 11 - i * 0.31) * 16) * k; g.fillStyle = c; g.fillRect(Math.round(x + i * (0.6 + k * 0.4)), Math.round(y - h + (1 - w * w) * 4), 4, Math.round(h)); }
    else for (const i of range(12)) { const q = (clock * 0.9 + some(i)) % 1; faded(g, 1 - q, () => dot(g, x + (some(i + 5) - 0.5) * 110, y - 10 - q * 110, 5, i % 2 ? '#7fe6d8' : '#e6fffb')); }
  }
  if (how === 'wisps') for (const i of range(3)) {
    const w = clock * 1.7 + (i * Math.PI * 2) / 3, z = Math.sin(w); if (z > 0 !== front) continue; const px = x + Math.cos(w) * 54, py = y - 48 + z * 14 + Math.sin(clock * 4 + i) * 3, b = brush(g, 3, ([c, d]) => [px / 3 + c, py / 3 + d]), c = [['#5aa0c8', '#a8e4ff'], ['#c88a3a', '#ffe0a0'], ['#a85a90', '#ffc0e4']][i]!;
    for (const n of [3, 2, 1]) faded(g, 0.4 / n, () => ell(g, x + Math.cos(w - n * 0.16) * 54, y - 48 + Math.sin(w - n * 0.16) * 14, 7 - n, 6 - n, c[1]!));
    b.shape([[-3, 0], [3, 0], [3, 3.6], [1.6, 2.4], [0, 3.8], [-1.6, 2.4], [-3, 3.6]], c[1]!); b.ball(0, 0, 3, 3, c[0]!, c[1]!, '#fff'); b.poly([[-2.6, 1], [2.6, 1], [2.6, 3], [-2.6, 3]], c[1]!); b.box(-1.5, -0.4, 0.8, 1.4, INKLINE); b.box(0.8, -0.4, 0.8, 1.4, INKLINE);
  }
  if (how === 'storm' && front) { for (const i of range(3)) { const o = Math.floor(clock * 7 + i * 0.6) + i * 31; if (some(o) < 0.4) continue; const w = some(o + 1) * 6.3, v = w + 0.9 + some(o + 2); bolt(g, [x + Math.cos(w) * 42, y - 48 + Math.sin(w) * 44], [x + Math.cos(v) * 46, y - 48 + Math.sin(v) * 46], o, 2, '#8fb4ff', 24); } ring(g, x, y, 38 + Math.sin(clock * 6) * 4, 0.24, 3, '#8fb4ff', 26); }
}

// ---- the entrance ----
export const ENTERS = 2.4, CRITS_LAST = 2.6, WON = 2.3;
const cracks = (g: Ctx, x: number, y: number, r: number, c: string): void => { for (const i of range(9)) { const a = (i * Math.PI * 2) / 9 + 0.2; let p: P = [x, y]; for (const k of [0.4, 0.75, 1]) { const q: P = [x + Math.cos(a + (some(i + k) - 0.5) * 0.4) * r * k, y + Math.sin(a) * r * 0.26 * k]; bar(g, p, q, () => 4 - k * 2, c); p = q; } } };
/** How hard the field trembles at `k` seconds after something of `much` landed. */
const thud = (k: number, much: number): number => (k > 0 && k < 0.35 ? much * (1 - k / 0.35) : 0);
export const tremble = (key: string, k: number): number => (key === 'meteor' ? thud(k - 0.55, 10) : key === 'thunder' ? thud(k - 0.3, 7) : key.startsWith('titan') ? thud(k, 12) : key === 'giant' ? thud(k, 14) : key === 'banner' ? thud(k - 0.3, 4) : 0);
export function entering(key: string, t: number): Moved {
  if (key === 'meteor' && t < 0.55) { const q = clamp(t / 0.55); return { ...HERE, dx: -150 * (1 - q * q), dy: -330 * (1 - q * q) }; }
  if (key === 'mist') return { ...HERE, dx: -46 * (1 - ease(clamp((t - 0.45) / 0.55))), see: clamp((t - 0.45) * 4) };
  if (key === 'thunder' && t < 0.3) return { ...HERE, see: 0 }; return HERE;
}
export function drawEnter(s: Stage, key: string, t: number, front: boolean): void {
  const { g, x, y, calm } = s;
  if (key === 'meteor') {
    if (t < 0.55) { if (!front) return; const m = entering(key, t), px = x + m.dx, py = y + m.dy - 40; if (!calm) for (const _ of range(5)) spark(px + (Math.random() - 0.5) * 60, py + (Math.random() - 0.5) * 60, -60 - Math.random() * 60, -120, 0, 0.4, 7, one(FIRES)); for (const i of range(3)) ring(g, px + 6, py + 8, 34 + i * 5, 1, 7 - i, FIRES[i]!, 34); return; }
    const k = t - 0.55; if (!front) faded(g, ENTERS - t, () => cracks(g, x, y, 84 * clamp(k / 0.1), k < 0.7 ? '#ff9a3c' : '#241d3c')); else { faded(g, 1 - k / 0.5, () => ring(g, x, y, 30 + k * 240, 0.25, 7, '#ffe680', 60)); bits(g, k, x, y, 22, 110, ['#6b5a48', '#ffb02e', '#3a4a40'], 8, y + 8); }
  }
  if (key === 'mist') {
    const open = along(t, [0, 0], [0.35, 1], [1.2, 1], [1.6, 0]), px = x - 46;
    if (!front && open > 0.02) { for (let i = 0; i < 6; i++) ell(g, px, y - 46, (32 - i * 3) * open, (56 - i * 4) * open, ['#ffffff', '#e6d0ff', '#c99bff', '#7a4fc0', '#3a2766', '#1d1238'][i]!); for (const i of range(12)) { const w = t * 3 + (i * Math.PI) / 6; dot(g, px + Math.cos(w) * 36 * open, y - 46 + Math.sin(w) * 62 * open, 5, i % 2 ? '#fff' : '#c99bff'); } }
    if (front) for (const i of range(16)) { const q = (t * 0.5 + some(i)) % 1; faded(g, (1 - q) * 0.5 * clamp(2.2 - t), () => ell(g, px + (some(i + 3) - 0.5) * 140 + q * 40, y - 2 - some(i + 8) * 16, 14 - q * 6, 5, '#e6e0ff')); }
  }
  if (key === 'thunder') {
    const k = t - 0.3; if (k < 0) { if (!front) for (const i of range(6)) dot(g, x + (some(i + Math.floor(t * 20)) - 0.5) * 70, y - some(i) * 24, 4, '#ffe680'); return; }
    if (!front) { faded(g, 1.8 - k, () => ell(g, x, y, 42, 9, 'rgba(20,14,40,.6)')); return; }
    if (k < 0.5) { faded(g, 1.4 - k * 3, () => { bolt(g, [x + 30, s.top], [x, y - 4], Math.floor(k * 16), 7, '#8fb4ff', 70); bolt(g, [x - 50, s.top], [x - 6, y - 40], Math.floor(k * 16) + 9, 3, '#8fb4ff', 60); }); if (!calm) faded(g, 0.4 - k * 4, () => { g.fillStyle = '#eef2ff'; g.fillRect(s.left - 20, s.top - 20, s.right - s.left + 40, s.bottom - s.top + 40); }); }
    if (k < 1.4) for (const i of range(4)) { const o = Math.floor(k * 14) + i * 7, w = some(o) * 6.3; faded(g, 1.4 - k, () => bolt(g, [x + Math.cos(w) * 20, y - 2], [x + Math.cos(w) * 72, y + Math.sin(w) * 14], o, 2, '#8fb4ff', 16)); }
  }
}

// ---- the critical: `k` counts from the moment it lands ----
export function drawCrit(s: Stage, key: string, style: Style | undefined, k: number, front: boolean): void {
  const { g, fx, fy, u, x } = s;
  if (key === 'dragon' && front) {
    const q = k / 1.25, L = 560 * Math.max(0.6, u), path = (p: number): P => [fx + p * L, fy - (52 - Math.sin(p * 9) * 50 + Math.abs(p) * 60) * u], seen = (p: P): number => clamp((p[0] - x + 60) / 40);
    for (let i = 22; i >= 1; i--) { const p = path(q - i * 0.028), [px, py] = p, r = (19 - i * 0.7) * u, a = seen(p); if (a <= 0 || px > s.right + 40) continue; faded(g, a, () => { ell(g, px, py, r + 3, r + 3, '#8f2430'); ell(g, px, py, r, r, '#ff5a2a'); ell(g, px, py - r * 0.2, r * 0.7, r * 0.6, i % 2 ? '#ffb02e' : '#ff9a3c'); if (i % 3 === 0) brush(g, 1).poly([[px - 6 * u, py - r], [px - 12 * u, py - r - 15 * u], [px + 5 * u, py - r]], '#ffe680'); }); if (!s.calm && i % 7 === 0) spark(px, py, -30, -20 - Math.random() * 40, 0, 0.4, 5, one(FIRES)); }
    const h = path(q), n = path(q + 0.02), w = Math.atan2(n[1] - h[1], n[0] - h[0]), z = 3 * u, b = brush(g, z, ([c, d]) => [h[0] / z + c * Math.cos(w) - d * Math.sin(w), h[1] / z + c * Math.sin(w) + d * Math.cos(w)]), jaw = 2 + Math.sin(k * 14) * 1.4; if (h[0] > s.right + 80) return;
    faded(g, seen(h), () => { b.shape([[-6, -7], [-2, -8], [5, -5], [15, -3], [15, 0], [4, 1], [-6, 5]], '#ff7a2a'); b.shape([[-4, 4], [4, 1.6 + jaw], [12, 2 + jaw], [11, 4 + jaw], [2, 6 + jaw], [-5, 7]], '#c2331a'); for (const c of [5, 8, 11, 14]) b.poly([[c - 1, 0], [c + 1, 0], [c, 2.6]], '#fff'); b.shape([[-3, -7], [-8, -10], [-15, -14], [-11, -8], [-6, -5]], '#ffe680'); b.shape([[-6, -4], [-14, -5], [-18, -3], [-12, -1], [-6, 0]], '#ffb02e'); b.oval(3, -3.6, 1.9, 1.7, '#fff3a0'); b.box(3, -4.2, 1.2, 2, INKLINE); b.line([12, -2], [20, -6 + Math.sin(k * 9) * 2], 0.7, '#ffe680'); });
  }
  if (key === 'blossom' && front && k > 0 && k < 2) {
    for (const i of range(80)) { const w = some(i) * 6.28 + k * (1.4 + some(i + 5)), r = (30 + some(i + 60) * 190) * ease(clamp(k / 0.7)) * u, px = fx + Math.cos(w) * r, py = fy - 70 * u + Math.sin(w) * r * 0.5 + k * k * 22; faded(g, (2 - k) * 1.3, () => { ell(g, px, py, 4 + Math.sin(k * 7 + i) * 2, 3, ['#ff8ac8', '#ffc0dc', '#ffe0ec', '#f05a9a'][i % 4]!); dot(g, px + 1, py - 1, 2, '#fff'); }); }
    for (const [a, b] of [[-0.7, 2.4], [2.3, 5.2]] as P[]) cut(g, [fx, fy - 62 * u], k, 92 * u, a, b, '#ff8ac8');
  }
  if (style) {
    const c = GLOW[style]; if (!front) { if (k < 0) { ell(g, fx, fy, (16 + 54 * clamp(k * 2 + 1)) * u, (5 + 8 * clamp(k * 2 + 1)) * u, 'rgba(0,0,0,.35)'); if (style === 'light') faded(g, 0.35 * clamp((k + 0.45) * 3), () => { g.fillStyle = '#ffe08a'; g.fillRect(fx - 26 * u, s.top, 52 * u, fy - s.top); g.fillStyle = '#fff'; g.fillRect(fx - 10 * u, s.top, 20 * u, fy - s.top); }); } else faded(g, (1.5 - k) * 1.4, () => cracks(g, fx, fy, 104 * u * clamp(k / 0.08), style === 'real' ? '#241d3c' : c[1]!)); return; }
    const tall = Math.round((['fists', 'shuriken', 'book', 'lute', 'drum', 'censer', 'sphere'].includes(s.arm) ? 150 : 176) * u), img = skyWeapon(s.arm, s.tier, style, tall, 0); fall(g, s.arm, s.calm, style, img, fx, fy + 4, k, 0.75, 380, 0.3, 0, tall > 100);
    if (style === 'spirit' && s.arm !== 'fists' && u > 0.9 && k > -0.3) { const q = clamp((k + 0.3) / 0.3), out = clamp((k - 0.75) / 0.7); hand(g, fx, fy + 4 - img.height + 44 - (1 - q * q) * 380 - out * 60, 1 - out); }
    if (k > 0 && k < 0.7) faded(g, 1 - k / 0.7, () => { ring(g, fx, fy, (40 + k * 220) * u, 0.25, 6, c[0]!, 60); ring(g, fx, fy, (24 + k * 160) * u, 0.25, 4, c[1]!, 44); });
  }
}

// ---- the victory ----
const FLAGS: Record<ClassKey, string> = { fighter: '#c2453c', ranger: '#2f9a58', mage: '#5b4ac4', rogue: '#4a3a6a', cleric: '#d9a520', bard: '#c0408a', monk: '#ee8a2e', paladin: '#3f6fc4' };
export function winning(key: string, t: number, far: number, u: number): Moved {
  if (key === 'dance') { const k = t * 2.2; return { ...HERE, dx: Math.sin(t * 4) * 20 * clamp((WON - t) * 4), dy: -Math.sin((k % 1) * Math.PI) * 34, flip: Math.floor(k * 2) % 2 === 1 }; }
  if (key === 'banner') return { ...HERE, dx: Math.max(0, far - 40 * u - 58) * ease(clamp(t / 0.25)) * (1 - ease(clamp((t - 1.7) / 0.5))) }; return HERE;
}
export function drawWin(s: Stage, key: string, t: number, front: boolean): void {
  const { g, x, y, fx, fy, u } = s;
  if (key === 'dance' && front) for (const i of range(7)) { const q = (t * 0.7 + i / 7) % 1; faded(g, (1 - q) * clamp((WON - t) * 3), () => tune(g, x - 70 + i * 24, y - 74 - q * 64, 2, ['#ff8ac8', '#ffd36b', '#7fe6d8'][i % 3]!, i % 2 === 0)); }
  if (key === 'works' && front) for (const i of range(3)) {
    const k = t - i * 0.3, px = fx - (250 - i * 130) * u, py = fy - (190 + [0, 30, -8][i]!) * u, c = ['#ffd36b', '#ff8ac8', '#7fe6d8'][i]!; if (k < 0) continue;
    if (k < 0.4) { const yy = fy - (fy - py) * ease(k / 0.4); for (const j of range(6)) dot(g, px + (some(j) - 0.5) * 4, yy + j * 7, 5 - j * 0.6, j ? '#ffb02e' : '#fff'); }
    else if (k < 1.7) { const q = (k - 0.4) / 1.3; faded(g, (1 - q) * 1.6, () => { for (const j of range(30)) { const w = (j * Math.PI * 2) / 15, r = (j < 15 ? 72 : 42) * (1 - (1 - q) ** 3) * u; for (const n of [0, 1, 2]) dot(g, px + Math.cos(w) * (r - n * 7), py + Math.sin(w) * (r - n * 7) + q * q * 34, 6 - n * 1.5, (j + n) % 2 ? '#fff' : c); } }); }
  }
  if (key === 'banner') {
    const q = clamp(t / 0.3), px = fx - 40 * u; if (front) { if (t > 0.3) bits(g, t - 0.3, px, fy, 14, 70, ['#6b5a48', '#3a4a40'], 6, fy + 6); return; }
    const ty = fy - 128 * u - 160 * (1 - q * q), h = 130 * u, wide = 84 * u, tall = 50 * u, col = FLAGS[s.cls ?? 'paladin'];
    faded(g, (WON - t) * 4, () => { bar(g, [px, ty], [px, ty + h], () => 9, INKLINE); bar(g, [px, ty + 2], [px, ty + h - 2], () => 5, '#c9a070'); ell(g, px, ty - 3, 6, 6, INKLINE); ell(g, px, ty - 3, 4, 4, '#ffd36b'); for (let i = 0; i < wide; i += 3) { const wave = Math.sin(s.clock * 5 - i * 0.07) * (i / 16), end = i > wide * 0.78 ? (i - wide * 0.78) * 0.6 : 0; g.fillStyle = INKLINE; g.fillRect(px + 5 + i, Math.round(ty + 5 + wave + end), 3, Math.round(tall + 6 - end * 2)); g.fillStyle = col; g.fillRect(px + 5 + i, Math.round(ty + 8 + wave + end), 3, Math.round(tall - end * 2)); } const m = ty + 32 * u + Math.sin(s.clock * 5 - 2.6) * 2.4, z = 13 * u; ell(g, px + 40 * u, m, z, z, '#fff'); g.fillStyle = '#fff'; g.fillRect(Math.round(px + 40 * u - z), Math.round(m), Math.round(z * 2 + 1), Math.round(15 * u)); for (const a of [35, 46]) dot(g, px + a * u, m, 5 * u, INKLINE); });
  }
}

// ---- the commit: `k` counts from the moment the strike lands, on whatever it goes for ----
export function striking(key: string, k: number, dx: number, dy: number, small: boolean): Moved | null {
  if (key !== 'giant' || k < -1.05 || k > 0.95) return null; const big = small ? 1.7 : 2.5, there = dx - 40, j = clamp((k + 0.5) / 0.5), r = k < 0.45 ? j : 1 - ease(clamp((k - 0.45) / 0.45));
  return { ...HERE, grow: along(k, [-1.05, 1], [-0.65, big], [0.45, big], [0.85, 1]), dx: there * r, dy: dy * r - (k < 0 ? Math.sin(j * Math.PI) * (small ? 40 : 90) : 0) };
}
/** A strike of several commits is larger: the bird and the ghost grow, and the rain is thicker. */
export function drawCommit(s: Stage, key: string, style: Style | undefined, k: number, front: boolean, n = 1): void {
  if (n > 1) {
    const { g, fx, fy } = s, m = more(n), big = 1 + m * (key === 'phoenix' ? 0.12 : 0.04); g.save(); g.translate(fx, fy); g.scale(big, big); g.translate(-fx, -fy); drawCommit(s, key, style, k, front); g.restore();
    if (style) for (const i of range(Math.ceil(m / 2))) drawCommit({ ...s, fx: fx + (i ? -11 : 10) * s.u }, key, style, k - 0.14 * (i + 1), front); return;
  }
  const { g, fx, fy, u } = s;
  if (key === 'phoenix' && front && k > -1.05 && k < 1.2) {
    const speed = Math.max(430, (fx - s.left + 60) / 1.05), px = fx + k * speed, py = fy - 58 * u - Math.min(1, k * k) * 95, flap = Math.sin(k * 9 + 1) * 20, z = u > 0.8 ? 3 : 2, b = brush(g, z, ([c, d]) => [px / z + c, py / z + d]), wing = (l: number[][], o: number): P[] => l.map(([c, d]): P => [c! + (o ? 9 : 0), d! - (o ? 3 : 0)]); if (px > s.right + 120) return;
    if (!s.calm) faded(g, 0.2 * clamp((k + 1.05) * 4) * clamp((1.2 - k) * 3), () => { g.fillStyle = '#ff7a2a'; g.fillRect(s.left - 20, s.top - 20, s.right - s.left + 40, s.bottom - s.top + 40); });
    for (const o of [1, 0]) { b.shape(wing([[2, 0], [-6, -8 - flap * 0.6], [-18, -18 - flap], [-27, -14 - flap], [-22, -6 - flap * 0.7], [-24, -flap * 0.5], [-15, 1 - flap * 0.2], [-14, 6], [-6, 5]], o), o ? '#c2331a' : '#ff5a2a'); b.poly(wing([[1, 0], [-6, -5 - flap * 0.5], [-17, -12 - flap * 0.9], [-13, -2 - flap * 0.3], [-6, 3]], o), o ? '#ff7a2a' : '#ffb02e'); }
    for (const [i, c] of ['#ff5a2a', '#ffb02e', '#ffe680'].entries()) b.shape([[-8, -1 + i], [-24, -4 + i * 5 + Math.sin(k * 8 + i) * 2], [-38, -3 + i * 8 + Math.sin(k * 8 + i) * 4], [-22, 3 + i * 5], [-7, 5]], c);
    b.shape([[-9, -2], [0, -5], [9, -3], [11, 0], [4, 5], [-6, 6]], '#ffb02e'); b.poly([[-6, 2], [6, 1], [2, 4.4], [-5, 5]], '#ffe680'); b.ball(12, -5, 4, 3.8, '#ff7a2a', '#ffb02e', '#ffe680'); b.shape([[15.4, -6.4], [21, -4], [15.4, -3]], '#fff3c4'); b.shape([[10, -8], [5, -14], [11, -10.6], [11, -16], [14, -9]], '#ffe680'); b.box(12.6, -6.4, 1.3, 1.7, INKLINE);
    if (!s.calm) for (const _ of range(4)) spark(px - 20 + (Math.random() - 0.5) * 110, py + (Math.random() - 0.5) * 60, -40, 20 + Math.random() * 40, 40, 0.8, 6, one(FIRES)); burst(g, [fx, fy - 62 * u], k, ['#fff', '#ffe680', '#ff7a2a'], 24, 110 * u);
  }
  if (key === 'giant' && k > 0) { if (!front) faded(g, 1.8 - k, () => cracks(g, fx - 10, fy, 130 * u, '#241d3c')); else { faded(g, 1 - k / 0.6, () => ring(g, fx - 10, fy, (60 + k * 300) * u, 0.22, 8, '#ffe9a0', 70)); bits(g, k, fx, fy, 30, 150 * u, ['#6b5a48', '#3a4a40', '#ffd36b'], 9, fy + 10); } }
  if (style) for (const i of range(15)) { const n = (i * 4) % 15, y = (-16 + ((n * 2) % 3) * 17 + some(i) * 5) * u; if (y > 2 !== front) continue; const z = Math.round((y < -4 ? 44 : y < 10 ? 54 : 64) * Math.max(0.7, u)); fall(g, s.arm, s.calm, style, skyWeapon(s.arm, s.tier, style, z, 0.2), fx + (-126 + n * 18 + (some(i) - 0.5) * 6) * u, fy + y, k + 0.35 - i * 0.07, 1.3 - i * 0.05, 330, 0.24, 0.2, false); }
}

// ---- the moment a feat of strength does something ----
/** How long each is shown. */
export const FEAT_LASTS: Record<string, number> = { power: 1.4, cleave: 0.8, focus: 1.6, crit: 1.4, lucky: 1.3, sneak: 1.1, treasure: 1.3, study: 3, inspire: 1.6, tough: 1, parry: 1.2, riposte: 1.3 };
/** `t` counts from the hit, or from the start of the turn for `focus`. `to` is another ghost it reaches. */
export function drawFeat(s: Stage, key: string, t: number, front: boolean, to?: P): void {
  const { g, x, y, fx, fy, u } = s, mid: P = [fx, fy - 58 * u]; if (t < 0) return;
  if (key === 'power') { if (!front) faded(g, (1.4 - t) * 1.5, () => cracks(g, fx, fy, 96 * u, '#241d3c')); else { faded(g, 1 - t * 2, () => ring(g, fx, fy, (30 + t * 280) * u, 0.25, 7, '#ff5a4a', 60)); bits(g, t, fx, fy, 18, 110 * u, ['#ff5a4a', '#6b5a48'], 7, fy + 8); } }
  if (!front) return;
  if (key === 'cleave') { cut(g, [fx - 50 * u, mid[1]], t * 0.8, 116 * u, -1.1, 1, '#ffd9a0'); cut(g, [fx + 10 * u, mid[1]], (t - 0.08) * 0.8, 126 * u, -0.9, 0.8, '#ff9a4a'); }
  if (key === 'focus') { const q = clamp(t / 1.1), r = (92 - 54 * ease(q)) * u; faded(g, clamp(t * 4) * clamp((1.6 - t) * 3) * 0.8, () => { ring(g, mid[0], mid[1], r, 1, 4, '#ff5a4a', 50); ring(g, mid[0], mid[1], r * 0.55, 1, 3, '#fff', 30); for (const i of range(4)) { const w = (i * Math.PI) / 2 + (1 - q) * 1.6; bar(g, [mid[0] + Math.cos(w) * (r - 10), mid[1] + Math.sin(w) * (r - 10)], [mid[0] + Math.cos(w) * (r + 12), mid[1] + Math.sin(w) * (r + 12)], () => 4, '#ff5a4a'); } }); }
  if (key === 'crit') faded(g, (1.4 - t) * 3, () => { const cy = y - 112, h = (n: number): P[] => range(6).map((i): P => [x + Math.cos((i * Math.PI) / 3 - Math.PI / 2) * n, cy + Math.sin((i * Math.PI) / 3 - Math.PI / 2) * n]), b = brush(g, 1); b.poly(h(19), INKLINE); b.poly(h(16), '#ffd36b'); g.font = 'bold 15px Consolas, monospace'; g.textAlign = 'center'; g.fillStyle = INKLINE; g.fillText('19', x, cy + 5); if (t < 0.5) ring(g, x, cy, 20 + t * 60, 1, 4, '#ffd36b', 26); });
  if (key === 'lucky') { const b = brush(g, 3, ([c, d]) => [x / 3 + c, (y - 104) / 3 - t * 8 + d]); faded(g, 1.3 - t, () => { for (const [c, d] of [[0, -2.4], [-2.4, 0], [2.4, 0], [0, 2.4]] as P[]) b.ball(c, d, 1.9, 1.9, '#2f8a4a', '#5fd07a', '#c8ffd8'); }); }
  if (key === 'sneak') { for (const px of [fx + 86 * u, x]) if (t < 0.7) faded(g, 0.8 - t * 1.2, () => { for (const i of range(12)) ell(g, px + (some(i) - 0.5) * (50 + t * 70), fy - 14 - some(i + 6) * 60 - t * 26, 12 - t * 8, 10 - t * 7, i % 2 ? '#5a3a9a' : '#2a1a4a'); }); cut(g, [fx + 8 * u, mid[1]], t, 60 * u, 0.4, 3.4, '#c99bff'); cut(g, [fx - 8 * u, mid[1]], t - 0.08, 52 * u, -2.6, 0.4, '#8a5fd0'); }
  if (key === 'treasure') for (const i of range(5)) { const v = t - 0.1 - i * 0.07; if (v < 0 || v > 0.75) continue; const q = v / 0.75, px = fx + (x - fx) * ease(q), py = mid[1] + (y - 50 - mid[1]) * q - Math.sin(q * Math.PI) * (60 + some(i) * 40), w = Math.abs(Math.cos(v * 14 + i)) * 6 + 1; ell(g, px, py, w + 2, 8, INKLINE); ell(g, px, py, w, 6, '#f2bb35'); if (w > 4) ell(g, px - 1, py - 1, w * 0.5, 3, '#fff3c4'); }
  if (key === 'study') faded(g, clamp(t * 3) * clamp((3 - t) * 3), () => { const py = y - 118 + Math.sin(t * 4) * 3, b = brush(g, 2, ([c, d]) => [x / 2 + c, py / 2 + d]); b.shape([[-9, -4], [0, -2], [9, -4], [9, 5], [0, 7], [-9, 5]], '#fff8e4'); b.line([0, -2], [0, 7], 0.8, '#8f6a4a'); for (const c of [-1, 1.4, 3.8]) { b.line([-7, c - 0.6], [-1.8, c + 0.4], 0.5, '#8a84b8'); b.line([1.8, c + 0.4], [7, c - 0.6], 0.5, '#8a84b8'); } });
  if (key === 'inspire' && to) { faded(g, 1 - t / 1.2, () => ring(g, x, y, 26 + t * 130, 0.3, 4, '#ffd36b', 50)); if (t > 0.3) faded(g, clamp((1.6 - t) * 2), () => { const b = brush(g, 2, ([c, d]) => [to[0] / 2 + c, (to[1] - 108) / 2 + d - Math.sin(t * 5)]); b.shape([[0, -6], [1.7, -2], [6, -1.7], [2.6, 1], [3.7, 5], [0, 2.7], [-3.7, 5], [-2.6, 1], [-6, -1.7], [-1.7, -2]], '#ffe680'); }); }
  if (key === 'tough') { faded(g, clamp((0.7 - t) * 3) * 0.6, () => { for (const [i, [c, d]] of ([[-26, -78], [4, -84], [-34, -48], [-3, -52], [26, -58], [-22, -20], [10, -22]] as P[]).entries()) for (const [n, k] of [[17, INKLINE], [14, i % 2 ? '#97a3bd' : '#cfd8ea']] as [number, string][]) brush(g, 1).poly(range(6).map((v): P => [x + c + 15 + Math.cos((v * Math.PI) / 3) * n, y + d + Math.sin((v * Math.PI) / 3) * n]), k); }); burst(g, [x + 34, y - 44], t, ['#fff', '#cfd8ea'], 12, 44); faded(g, 1 - t, () => heartAt(g, x + 30, y - 92 - t * 10, 3, '#6ee08a')); }
  if (key === 'parry') { faded(g, 1 - t / 0.7, () => { for (const i of range(3)) for (let w = -1.3; w <= 1.3; w += 0.06) dot(g, x - 14 + Math.cos(w) * (62 - i * 6), y - 46 + Math.sin(w) * (62 - i * 6), 6, ['#fff', '#8ab4ff', '#3f7fd0'][i]!); }); burst(g, [x + 48, y - 46], t, ['#fff', '#ffd36b', '#8ab4ff'], 16, 56); }
  if (key === 'riposte') { if (t < 0.4) faded(g, 1 - t, () => ring(g, x, y - 46, 66 - t * 100, 1, 5, '#ffd36b', 34)); const q = clamp((t - 0.35) / 0.2); if (q > 0 && t < 0.75) faded(g, 1 - clamp((t - 0.55) / 0.2), () => bar(g, [x + 30, y - 46], [x + 30 + (mid[0] - x - 30) * q, y - 46 + (mid[1] - y + 46) * q], (p) => 2 + p * 6, '#ffd36b')); burst(g, mid, t - 0.55, ['#fff', '#ffd36b'], 14, 50 * u); }
}
