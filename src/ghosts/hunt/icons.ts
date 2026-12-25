/** The round pixel signs of the feats, drawn with the same brush as the ghosts. */
import { brush, INKLINE, type Brush } from './brush';
import type { FeatKey } from './feats';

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
};

const cache = new Map<FeatKey, string>();
/** A feat's sign as an image address. */
export function sign(key: FeatKey): string {
  const old = cache.get(key); if (old) return old;
  const c = document.createElement('canvas'); c.width = c.height = 48; const b = brush(c.getContext('2d')!, 3), [bg, draw] = SIGNS[key];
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
