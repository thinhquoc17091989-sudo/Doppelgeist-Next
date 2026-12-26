/** The round pixel signs of the feats, drawn with the same brush as the ghosts. */
import { brush, INKLINE, type Brush, type P } from './brush';
import { flame, range } from './stuff';
import type { FeatKey } from './feats';
import { lookOf, type Style } from './looks';

const swordIn = (b: Brush, c: string, l: string): void => { b.shape([[5, 11.6], [11.4, 2.8], [13, 4.2], [7, 13]], c); b.line([6.4, 11.4], [12, 3.8], 0.5, l); b.line([3.6, 9.6], [8.4, 13.6], 1.3, '#ffd36b'); };
const blade = (b: Brush, a: number, c: string): void => { b.line([a, 12], [a + 4, 4], 1.8, INKLINE); b.line([a, 12], [a + 4, 4], 1, c); b.line([a - 0.6, 9.6], [a + 2, 11], 1, '#ffd36b'); };

const SIGNS: Record<FeatKey, [string, (b: Brush) => void]> = {
  power: ['#c2453c', (b) => { b.line([5, 13], [10, 4], 1.4, '#e3c3a5'); b.shape([[8, 3], [13.4, 3.6], [13, 9], [10.4, 7]], '#e8eefc'); }],
  cleave: ['#c2453c', (b) => { for (let k = 0; k <= 20; k++) { const a = -2.6 + (k / 20) * 2.9; b.oval(8 + Math.cos(a) * 4.6, 9 + Math.sin(a) * 4.6, 0.5 + k / 22, 0.5 + k / 22, k > 15 ? '#fff' : '#ffd9a0'); } b.line([4, 12], [11, 7], 1, '#e8eefc'); }],
  focus: ['#3f7fd0', (b) => { b.oval(8, 8, 4.8, 4.8, '#fff'); b.oval(8, 8, 3.2, 3.2, '#e0473f'); b.oval(8, 8, 1.4, 1.4, '#fff'); }],
  crit: ['#3f7fd0', (b) => {
    b.shape([[8, 2.6], [13, 5.4], [13, 11], [8, 13.6], [3, 11], [3, 5.4]], '#eef2ff');
    for (const [a, c, w, h] of [[5.4, 5.6, 0.9, 5], [7.8, 5.6, 2.8, 0.9], [7.8, 5.6, 0.9, 2.8], [7.8, 7.6, 2.8, 0.9], [9.7, 5.6, 0.9, 5], [7.8, 9.7, 2.8, 0.9]] as [number, number, number, number][]) b.box(a, c, w, h, INKLINE);
  }],
  flurry: ['#2fae7e', (b) => { blade(b, 4, '#e8eefc'); blade(b, 8, '#e8eefc'); }],
  flurry2: ['#2fae7e', (b) => { blade(b, 2.6, '#e8eefc'); blade(b, 5.8, '#e8eefc'); blade(b, 9, '#ffd36b'); }],
  lucky: ['#8b68e0', (b) => { for (const [a, c] of [[8, 5.4], [5.4, 8], [10.6, 8], [8, 10.6]] as [number, number][]) b.ball(a, c, 1.9, 1.9, '#2f8a4a', '#5fd07a', '#c8ffd8'); }],
  sneak: ['#8b68e0', (b) => { b.shape([[7, 10], [11.6, 2.6], [12.4, 3.4], [8.6, 11]], '#e8eefc'); b.line([5.4, 9], [10, 12], 1.2, '#ffd36b'); b.line([7, 11], [5, 13.4], 1.4, '#3a2f55'); }],
  watch: ['#2b3a6b', (b) => { b.oval(8, 8, 4.6, 4.6, '#f6ecc4'); b.oval(10.2, 6.6, 3.8, 3.8, '#2b3a6b'); for (const [a, c] of [[11.6, 10.6], [12.6, 4]] as [number, number][]) b.box(a, c, 0.8, 0.8, '#fff'); }],
  treasure: ['#a9744a', (b) => { b.ball(8, 8, 4.6, 4.6, '#b8860f', '#f2bb35', '#fff3c4'); b.box(7.4, 5.4, 1.2, 5.2, '#8f6212'); }],
  study: ['#a9744a', (b) => { b.shape([[2.8, 4.4], [8, 5.6], [13.2, 4.4], [13.2, 11.4], [8, 12.6], [2.8, 11.4]], '#fff'); b.line([8, 5.6], [8, 12.4], 0.5, INKLINE); for (const c of [7, 8.6, 10.2]) { b.line([4, c - 0.4], [6.8, c + 0.2], 0.34, '#8a84b8'); b.line([9.2, c + 0.2], [12, c - 0.4], 0.34, '#8a84b8'); } }],
  inspire: ['#d9a520', (b) => { b.shape([[8, 2.4], [9.6, 6.2], [13.6, 6.4], [10.4, 9], [11.6, 13], [8, 10.6], [4.4, 13], [5.6, 9], [2.4, 6.4], [6.4, 6.2]], '#fff3a0'); }],
  tough: ['#6f7f99', (b) => { b.shape([[3.4, 4], [8, 2.6], [12.6, 4], [12, 10], [8, 13.6], [4, 10]], '#cfd8ea'); b.box(7.3, 5, 1.4, 5.4, '#c2453c'); b.box(5.3, 7, 5.4, 1.4, '#c2453c'); }],
  riposte: ['#2fae7e', (b) => { b.line([3.4, 6], [11, 6], 1.3, '#fff'); b.poly([[10, 3.4], [13.6, 6], [10, 8.6]], '#fff'); b.line([5, 11], [12.6, 11], 1.3, '#ffd36b'); b.poly([[6, 8.4], [2.4, 11], [6, 13.6]], '#ffd36b'); }],
  parry: ['#3f7fd0', (b) => { swordIn(b, '#e8eefc', '#fff'); b.line([4, 4], [12, 12], 1.6, '#ffd36b'); }],
};
/** The signs of the feats that are only seen. */
const SEEN: Record<string, [string, (b: Brush) => void]> = {
  flame: ['#a8331f', (b) => { flame(b, 8, 13.4, 10.6); }],
  frost: ['#2f7aa8', (b) => { for (const a of [0, 1, 2]) { const c = Math.cos((a * Math.PI) / 3 + 0.52) * 5, s = Math.sin((a * Math.PI) / 3 + 0.52) * 5; b.line([8 - c, 8 - s], [8 + c, 8 + s], 1.1, '#fff'); } b.oval(8, 8, 1.6, 1.6, '#8fe0ff'); }],
  shadow: ['#3a2766', (b) => { swordIn(b, '#8a5fd0', '#d9c4ff'); }],
  fire: ['#1d6f78', (b) => { for (const [x, h] of [[4.4, 6], [11.6, 6], [8, 10]] as P[]) { b.shape([[x - 2, 13], [x - 1.4, 13 - h * 0.6], [x + 0.4, 13 - h], [x + 2, 13 - h * 0.4], [x + 1.8, 13]], '#7fe6d8'); b.poly([[x - 0.8, 13], [x, 13 - h * 0.5], [x + 0.9, 13]], '#fff'); } }],
  wisps: ['#5b4a9a', (b) => { for (const [x, y] of [[8, 5], [4.6, 10.4], [11.4, 10.4]] as P[]) { b.ball(x, y, 2.1, 2.1, '#b9b2e0', '#ece8ff', '#fff'); b.box(x - 1, y - 0.2, 0.6, 0.9, INKLINE); b.box(x + 0.5, y - 0.2, 0.6, 0.9, INKLINE); } }],
  storm: ['#39488f', (b) => { b.shape([[9.6, 2.4], [4.4, 8.8], [7.6, 8.8], [6, 13.8], [11.8, 6.8], [8.6, 6.8]], '#ffe680'); }],
  meteor: ['#a8331f', (b) => { b.shape([[13.6, 2.4], [11.6, 7.6], [7.4, 10.4], [5, 8]], '#ff9a3c'); b.ball(5.8, 10, 2.8, 2.8, '#59412f', '#8f6a4a', '#d9a870'); }],
  mist: ['#5a3a9a', (b) => { b.oval(8, 8, 4, 5.6, '#e6d0ff'); b.oval(8, 8, 2.7, 4.2, '#2a1a4a'); b.oval(8, 9, 1.4, 1.8, '#fff'); }],
  thunder: ['#39488f', (b) => { b.shape([[8.8, 1.6], [5.4, 6.6], [7.8, 6.6], [6.6, 11], [11, 5.4], [8.8, 5.4]], '#ffe680'); b.line([3, 12.6], [13, 12.6], 1.1, '#fff'); }],
  dragon: ['#8f2430', (b) => { b.shape([[3, 11], [4, 5.6], [8, 4], [12.8, 7.4], [12.6, 9.4], [8, 9.4], [7, 12.4]], '#ff9a3c'); b.line([5, 5], [2.4, 2.8], 1, '#ffe680'); b.line([7, 4.4], [5.6, 1.9], 1, '#ffe680'); b.box(8, 5.8, 1.3, 1.3, INKLINE); }],
  blossom: ['#a03a78', (b) => { for (const k of range(5)) { const a = (k * Math.PI * 2) / 5 - Math.PI / 2; b.oval(8 + Math.cos(a) * 3.1, 8 + Math.sin(a) * 3.1, 2.1, 2.1, '#ffc0dc'); } b.oval(8, 8, 1.3, 1.3, '#ffd36b'); }],
  dance: ['#8a2a66', (b) => { b.line([6.4, 4], [6.4, 11], 1, '#fff'); b.line([11.4, 3], [11.4, 10], 1, '#fff'); b.line([6.4, 4], [11.4, 3], 1.5, '#fff'); b.oval(5.3, 11.2, 1.7, 1.3, '#fff'); b.oval(10.3, 10.2, 1.7, 1.3, '#fff'); }],
  works: ['#2b3a6b', (b) => { for (const k of range(8)) { const a = (k * Math.PI) / 4; b.line([8 + Math.cos(a) * 2, 8 + Math.sin(a) * 2], [8 + Math.cos(a) * 5.2, 8 + Math.sin(a) * 5.2], 1, ['#ffd36b', '#ff8ac8', '#7fe6d8'][k % 3]!); } }],
  banner: ['#2f7a55', (b) => { b.line([5, 2.6], [5, 13.4], 1.1, '#e3c3a5'); b.shape([[5.6, 3], [12.8, 4], [10.8, 6.2], [12.8, 8.6], [5.6, 9]], '#ffd36b'); }],
  phoenix: ['#a8331f', (b) => { b.shape([[8, 6], [2.4, 3], [3.4, 8], [7, 10]], '#ffb02e'); b.shape([[8, 6], [13.6, 3], [12.6, 8], [9, 10]], '#ffb02e'); b.shape([[8, 3.6], [9.6, 7], [8, 13.4], [6.4, 7]], '#ffe680'); }],
  original: ['#6d6880', (b) => { b.shape([[4, 12.6], [4, 7], [5.6, 4.2], [8, 3.4], [10.4, 4.2], [12, 7], [12, 12.6], [10, 11.4], [8, 12.6], [6, 11.4]], '#f3effa'); b.box(5.9, 6.8, 1.2, 2, INKLINE); b.box(8.9, 6.8, 1.2, 2, INKLINE); }],
  giant: ['#9a6a1a', (b) => { b.ball(8, 8.6, 4.6, 4.8, '#c9b9e8', '#f3effa', '#fff'); b.box(5.8, 7.4, 1.2, 2, INKLINE); b.box(9, 7.4, 1.2, 2, INKLINE); }],
};
/** What the weapon from the sky is made of: the ground of its sign, its colour, its light and its edge. */
const MADE: Record<Style, [string, string, string]> = { real: ['#2f3f7a', '#f2bb35', '#fff3c4'], light: ['#a8771a', '#fff8dc', '#ffffff'], spirit: ['#39488f', '#a9c8ff', '#f2f8ff'], crystal: ['#2f7aa8', '#8fe0ff', '#ffffff'], lava: ['#7a1f16', '#3f2c36', '#ff9a3c'], stars: ['#4a3a9a', '#1f1650', '#ffd36b'] };
const fallen = (b: Brush, x: number, y: number, n: number, c: string, l: string): void => { b.shape([[x - n * 0.2, y - n * 0.5], [x + n * 0.2, y - n * 0.5], [x + n * 0.2, y + n * 0.24], [x, y + n * 0.52], [x - n * 0.2, y + n * 0.24]], c); b.line([x, y - n * 0.34], [x, y + n * 0.3], 0.5, l); b.line([x - n * 0.36, y - n * 0.5], [x + n * 0.36, y - n * 0.5], n * 0.13, l); };

const cache = new Map<string, string>();
/** A feat's sign as an image address, of strength or only seen. */
export function sign(key: string): string {
  const old = cache.get(key); if (old) return old;
  const c = document.createElement('canvas'); c.width = c.height = 48; const b = brush(c.getContext('2d')!, 3), l = lookOf(key), made = l?.style && MADE[l.style], [bg, draw] = made ? [made[0], (x: Brush): void => { if (l!.group === 'crit') fallen(x, 8, 8, 11, made[1], made[2]); else for (const [a, c] of [[4.6, 6.4], [8, 9.6], [11.4, 6]] as [number, number][]) fallen(x, a, c, 6.6, made[1], made[2]); }] as const : SEEN[key] ?? SIGNS[key as FeatKey];
  b.oval(8, 8, 7.6, 7.6, INKLINE); b.oval(8, 8, 7, 7, bg); b.oval(6.4, 5.6, 3, 2, 'rgba(255,255,255,.22)'); draw(b);
  const url = c.toDataURL(); cache.set(key, url); return url;
}

let wit = '';
/** The sign of Wisdom: a small star with an eye in it. */
export function wiseSign(): string {
  if (wit) return wit; const c = document.createElement('canvas'), x = c.getContext('2d')!, of: Record<string, string> = { a: '#4a45c4', b: '#8f88ff', c: '#ffffff', d: '#1f1a55' }; c.width = c.height = 9;
  ['....a....', '....a....', '...aba...', '..abcba..', 'aabcdcbaa', '..abcba..', '...aba...', '....a....', '....a....'].forEach((r, j) => [...r].forEach((p, i) => { if (of[p]) { x.fillStyle = of[p]; x.fillRect(i, j, 1, 1); } }));
  return (wit = c.toDataURL());
}
