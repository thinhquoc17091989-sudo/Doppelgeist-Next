/** The nine weapons of the classes, each drawn in six tiers and with an attack of its own. */
import { ell, INKLINE, type Brush, type Ctx, type P } from './brush';
import type { ArmKey } from './classes';

const clamp = (n: number): number => Math.max(0, Math.min(1, n)), ease = (n: number): number => { const p = clamp(n); return p * p * (3 - 2 * p); };
/** Runs through points in time: [seconds, value]. */
const along = (t: number, ...k: [number, number][]): number => { if (t <= k[0]![0]) return k[0]![1]; for (let i = 1; i < k.length; i++) if (t <= k[i]![0]) return k[i - 1]![1] + (k[i]![1] - k[i - 1]![1]) * ease((t - k[i - 1]![0]) / (k[i]![0] - k[i - 1]![0])); return k.at(-1)![1]; };

/** The stuff each tier is made of: wood, steel, gold, ice, fire, souls. `s` are its sparks. */
type Stuff = { m: string; d: string; l: string; g: string; h: string; k: string; s: [string, string] };
const STUFF: Stuff[] = [
  { m: '#a9743a', d: '#75502c', l: '#dcae74', g: '#8f9ab0', h: '#6b4425', k: '#a57a4c', s: ['#e0b070', '#a9743a'] },
  { m: '#cfd8ea', d: '#97a3bd', l: '#ffffff', g: '#f2bb35', h: '#6b4425', k: '#b98f55', s: ['#bcd4ff', '#dfe6f5'] },
  { m: '#f2bb35', d: '#b8860f', l: '#fff3c4', g: '#3f6fc4', h: '#2f3f7a', k: '#6f8fe0', s: ['#ffd36b', '#ffb02e'] },
  { m: '#8fe0ff', d: '#3f9cc8', l: '#ffffff', g: '#6f5a9a', h: '#4f4480', k: '#a996d8', s: ['#bdf3ff', '#55b4dd'] },
  { m: '#ff7a2a', d: '#c2331a', l: '#ffe680', g: '#8f2430', h: '#4a1f22', k: '#a8503a', s: ['#ffb02e', '#ff5a2a'] },
  { m: '#c99bff', d: '#7a4fc0', l: '#ffffff', g: '#ece8f4', h: '#3a2f55', k: '#7a6aa8', s: ['#d9c4ff', '#8a5fd0'] }];
const haft = (b: Brush, from: P, to: P, s: Stuff): void => { b.line(from, to, 2.3, INKLINE); b.line(from, to, 1.5, s.h); b.line([from[0] - 0.4, from[1]], [to[0] - 0.4, to[1]], 0.34, s.k); };
const skull = (b: Brush, x: number, y: number, r: number): void => { b.ball(x, y, r, r, '#b9b2cc', '#ece8f4', '#fff'); for (const d of [-1, 1]) { b.box(x + d * r * 0.42 - r * 0.24, y - r * 0.1, r * 0.48, r * 0.5, INKLINE); b.box(x + d * r * 0.42 - 0.17, y, 0.34, 0.34, '#c99bff'); } b.box(x - r * 0.4, y + r * 0.7, r * 0.8, 0.34, INKLINE); };
const flame = (b: Brush, x: number, y: number, h: number): void => { b.shape([[x - h * 0.34, y], [x - h * 0.3, y - h * 0.45], [x - h * 0.05, y - h * 0.6], [x + h * 0.1, y - h], [x + h * 0.36, y - h * 0.4], [x + h * 0.32, y]], '#ff5a2a'); b.poly([[x - h * 0.16, y], [x, y - h * 0.5], [x + h * 0.18, y]], '#ffe680'); };
const gem = (b: Brush, x: number, y: number, r: number, c: string, l = '#fff'): void => { b.shape([[x, y - r * 1.5], [x + r, y], [x, y + r * 1.5], [x - r, y]], c); b.line([x - r * 0.3, y - r * 0.6], [x - r * 0.3, y + r * 0.2], 0.34, l); };
const mirror = (f: (x: (n: number) => number, d: number) => void, at: number): void => { for (const d of [-1, 1]) f((n) => at + d * n, d); };

// ---- swords, and their shields ----
const BLADES: [P[], P[]][] = [
  [[[27.4, 21.4], [27.2, 10], [28.4, 8], [30.2, 8.8], [30.6, 21.4]], [[29.4, 9], [30.2, 8.8], [30.6, 21.4], [29.4, 21.4]]],
  [[[27.6, 21.4], [27.6, 8.4], [29, 5.4], [30.4, 8.4], [30.4, 21.4]], [[29, 6], [30.4, 8.4], [30.4, 21.4], [29, 21.4]]],
  [[[26.4, 21.4], [26.8, 16], [25.6, 8], [29, 3], [32.4, 8], [31.2, 16], [31.6, 21.4]], [[29, 3.6], [32.4, 8], [31.2, 16], [31.6, 21.4], [29, 21.4]]],
  [[[27, 21.4], [25.4, 17.6], [27.2, 16.4], [25.8, 11.4], [27.8, 10.4], [28.4, 3.6], [31, 8.6], [30.4, 12], [32.6, 14.6], [30.8, 17], [31.4, 21.4]], [[29.2, 6], [31, 8.6], [30.4, 12], [32.6, 14.6], [30.8, 17], [31.4, 21.4], [29.4, 21.4]]],
  [[[27.2, 21.4], [26, 18.4], [28, 15.6], [26.2, 12.4], [28.4, 9.4], [27.6, 6.4], [30, 2.6], [30.4, 6.6], [32, 9.6], [30.4, 12.6], [32.2, 15.6], [30.4, 18.4], [31, 21.4]], [[29.4, 20], [28.8, 16], [29.6, 12.6], [29.2, 9.4], [30, 4.6], [30.4, 6.6], [32, 9.6], [30.4, 12.6], [32.2, 15.6], [30.4, 18.4], [31, 21.4]]],
  [[[27.4, 21.4], [26.2, 15], [27.2, 8.6], [31, 4.2], [36.6, 2.6], [33, 7], [31.4, 11.6], [32.6, 13], [31, 15.6], [31.2, 21.4]], [[29.6, 21.4], [28.8, 14], [30, 8.8], [36.6, 2.6], [33, 7], [31.4, 11.6], [32.6, 13], [31, 15.6], [31.2, 21.4]]]];
function sword(b: Brush, n: number): void {
  const s = STUFF[n]!, [edge, shade] = BLADES[n]!; b.shape(edge, s.m); b.poly(shade, s.d);
  if (n === 0) { b.line([28.4, 10], [28.6, 20], 0.34, s.l); b.line([27.6, 15], [29, 13.4], 0.5, '#f3e4c4'); b.line([27.6, 16.4], [29.4, 15], 0.5, '#f3e4c4'); }
  if (n === 1) b.line([28.2, 9], [28.2, 20.6], 0.34, s.l);
  if (n === 2) { b.line([27.8, 9], [28, 20.6], 0.5, s.l); b.line([29, 9], [29, 20], 0.8, '#fff3c4'); for (const c of [11, 14, 17]) b.box(28.7, c, 0.7, 0.7, '#3f6fc4'); }
  if (n === 3) { b.line([28, 11.4], [28.2, 20], 0.5, s.l); b.line([28.6, 6], [28.6, 10], 0.34, s.l); b.box(33.6, 9.4, 0.8, 0.8, '#fff'); b.box(24, 13, 0.7, 0.7, '#fff'); }
  if (n === 4) { b.line([28, 20], [28.6, 9], 0.9, '#ffb02e'); b.line([28.4, 19], [29, 10], 0.34, s.l); for (const [a, c] of [[34, 7], [24.6, 9.6], [33.6, 13]] as P[]) b.box(a, c, 0.8, 0.8, '#ffd36b'); }
  if (n === 5) { b.line([28, 20], [28, 13], 0.5, s.l); b.line([28, 13], [30.6, 7], 0.5, s.l); for (const c of [12.4, 15.4, 18.4]) b.box(28.6, c, 1.2, 0.8, '#3a2f55'); }
  const wide = [3, 3.6, 5, 4, 4.4, 4][n]!; b.line([29 - wide, 21.8], [29 + wide, 21.8], 2.2, INKLINE); b.line([29 - wide, 21.8], [29 + wide, 21.8], 1.4, s.g);
  if (n === 2) mirror((X) => b.shape([[X(4.4), 21], [X(7), 18.6], [X(6.4), 22.4]], s.g), 29); if (n === 4) mirror((X) => b.shape([[X(3.6), 21], [X(6.8), 17.4], [X(6), 22.6]], s.g), 29);
  b.line([29, 23], [29, 27], 2, INKLINE); b.line([29, 23], [29, 27], 1.3, s.h); b.oval(29, 28, 1.3, 1.3, INKLINE); b.oval(29, 28, 0.9, 0.9, s.g); if (n === 5) skull(b, 29, 21.6, 1.9); else if (n > 1) b.oval(29, 21.8, 0.9, 0.9, s.l);
}
function shield(b: Brush, n: number): void {
  const s = STUFF[n]!, star = (c: string): void => { b.line([9, 19.6], [9, 27.4], 0.8, c); b.line([5.8, 22.8], [12.2, 22.8], 0.8, c); };
  if (n === 0) { b.ball(9, 23.6, 5, 5, s.d, s.m, s.l); for (const a of [6.4, 9, 11.6]) b.line([a, 20], [a, 27.4], 0.34, s.d); b.ball(9, 23.6, 1.4, 1.4, '#59627a', '#aebad0', '#fff'); }
  if (n === 1) { b.shape([[4.4, 19.4], [9, 18], [13.6, 19.4], [13.2, 25], [9, 29.6], [4.8, 25]], '#4a78c8'); b.poly([[9, 18.4], [13.2, 19.8], [12.8, 24.8], [9, 28.8]], '#2f5aa8'); star('#dfe6f5'); }
  if (n === 2) { b.shape([[3.6, 17.6], [6.4, 18.6], [9, 16.8], [11.6, 18.6], [14.4, 17.6], [14, 25], [9, 30.4], [4, 25]], s.m); b.poly([[5.4, 19.8], [12.6, 19.8], [12.2, 24.6], [9, 28], [5.8, 24.6]], '#c23a35'); b.ball(9, 23, 1.9, 1.9, '#b8860f', '#ffd36b', '#fff3c4'); for (const a of [6.6, 11.4]) b.line([9, 23], [a, 20.4], 0.5, '#ffd36b'); }
  if (n === 3) { b.shape([[9, 16.8], [13.6, 19.4], [14.4, 24], [11.4, 26], [9, 30.6], [6.6, 26], [3.6, 24], [4.4, 19.4]], s.m); b.poly([[9, 17.4], [13.2, 19.8], [13.8, 23.8], [9, 25]], s.d); for (const [a, c] of [[9, 17.6], [4.8, 20], [6.8, 25.6]] as P[]) b.line([a, c], [9, 22.8], 0.5, '#fff'); }
  if (n === 4) { flame(b, 5.4, 20, 5); flame(b, 12.6, 20, 5); b.shape([[4, 19], [9, 20.4], [14, 19], [13.4, 25.4], [9, 30], [4.6, 25.4]], '#8f2430'); b.poly([[9, 20.8], [13.4, 19.8], [12.8, 25], [9, 29]], '#5f1620'); flame(b, 9, 27, 5.6); }
  if (n === 5) { b.shape([[4, 18], [6.6, 19.4], [9, 17], [11.4, 19.4], [14, 18], [14.4, 23.4], [9, 31], [3.6, 23.4]], '#3a2f55'); b.line([4.6, 19.4], [4.6, 23], 0.5, s.m); b.line([4.6, 23], [9, 29.4], 0.5, s.m); b.line([13.4, 19.4], [13.4, 23], 0.5, s.m); b.line([13.4, 23], [9, 29.4], 0.5, s.m); skull(b, 9, 22.8, 2.7); }
}
// ---- axes ----
function axe(b: Brush, n: number): void {
  const s = STUFF[n]!; haft(b, [29, 30], [29, n === 0 ? 8 : 5], s); for (const c of [20, 22, 27]) b.line([28.2, c], [29.8, c + 0.5], 0.4, INKLINE);
  const wing = (pts: P[], edge: P[], both: boolean): void => { for (const d of both ? [-1, 1] : [1]) { const at = (l: P[]): P[] => l.map(([a, c]) => [29 + d * a, c]); b.shape(at(pts), s.m); b.poly(at(edge), n === 1 || n === 2 ? s.l : s.d); } };
  if (n === 0) { b.shape([[27, 8.4], [33.4, 6.6], [36.4, 9.6], [35.6, 13.4], [31.6, 13.6], [27, 12.2]], '#8f9ab0'); b.poly([[33.4, 7], [36, 9.6], [35.2, 13], [33, 13]], '#c3cedf'); for (const c of [9, 10.6]) b.line([27.4, c], [31, c + 1.4], 0.6, '#e3c3a5'); }
  if (n === 1) { wing([[0.8, 6.6], [5, 5], [8.4, 4], [9.2, 9], [8, 15.6], [5.6, 17], [4.6, 12.6], [0.8, 11.8]], [[7, 4.6], [8.4, 4], [9.2, 9], [8, 15.6], [6.4, 16.2], [7.4, 10]], false); b.shape([[28, 7], [24.4, 8.6], [28, 11.4]], s.d); }
  if (n === 2) { wing([[1, 7], [5, 4.4], [7.6, 7], [8.2, 10.6], [7, 14.4], [4.6, 16], [1, 12.8]], [[5, 4.8], [7.6, 7], [8.2, 10.6], [7, 14.4], [4.8, 15.6], [6, 10.4]], true); b.ball(29, 10, 1.6, 2, '#2f3f7a', '#3f6fc4', '#bcd4ff'); b.shape([[27.6, 5.6], [29, 1.6], [30.4, 5.6]], s.m); }
  if (n === 3) { wing([[0.8, 9], [3, 3.4], [4.6, 7], [8.6, 3], [7.8, 8.6], [10.4, 11], [7, 12.4], [6.8, 17], [3.4, 13.4], [0.8, 14]], [[4.6, 9.4], [7.8, 8.6], [10.4, 11], [7, 12.4], [6.8, 17], [4, 12.8]], false); gem(b, 26.4, 10, 1.6, s.m); b.line([31, 8.4], [33, 10], 0.5, '#fff'); b.box(38, 5, 0.8, 0.8, '#fff'); gem(b, 29, 4.4, 1.1, '#d5f4ff'); }
  if (n === 4) { wing([[1, 8.4], [4, 6.6], [7, 1.6], [8, 5.4], [11, 5], [9.6, 8.6], [11, 11.6], [8, 12.2], [6.4, 15.6], [4, 12.4], [1, 12.4]], [[3, 9], [6.6, 6], [8.2, 8.6], [6.6, 12], [3, 11.4]], true); mirror((X) => { b.line([X(2), 10.2], [X(6.4), 8.6], 0.8, '#ffe680'); b.line([X(2), 11], [X(6), 11.2], 0.5, '#ffb02e'); }, 29); b.ball(29, 10.2, 1.8, 2, '#8f2430', '#ffb02e', '#fff3a0'); }
  if (n === 5) { wing([[1, 8.6], [4.6, 9.6], [6.4, 7.6], [5.6, 3], [9.4, 6], [10.4, 10.6], [8.6, 15.4], [4.8, 18], [6.4, 14], [4.4, 12], [1, 12.4]], [[7.2, 5], [9.4, 6], [10.4, 10.6], [8.6, 15.4], [6, 17], [8, 11.6]], true); skull(b, 29, 9.8, 2.8); mirror((X) => b.line([X(9), 7.6], [X(9.6), 11], 0.34, '#fff'), 29); }
}
// ---- hammers ----
function hammer(b: Brush, n: number): void {
  const s = STUFF[n]!; haft(b, [29, 30], [29, 9], s);
  if (n === 0) { b.shape([[24, 6.8], [34, 6.8], [34, 14], [24, 14]], s.m); b.poly([[24, 11.6], [34, 11.6], [34, 14], [24, 14]], s.d); for (const a of [25, 32.4]) { b.box(a, 6.6, 0.9, 7.4, '#8f9ab0'); } b.oval(29, 9.4, 1.4, 1, s.d); b.oval(29, 9.4, 0.7, 0.5, s.l); b.line([26.6, 8], [31.6, 8], 0.34, s.l); }
  if (n === 1) { b.shape([[22.6, 6], [35.4, 6], [36.4, 7.4], [36.4, 13.4], [35.4, 14.8], [22.6, 14.8], [21.6, 13.4], [21.6, 7.4]], '#8f9ab0'); b.poly([[22.6, 11.6], [36.4, 11.6], [35.4, 14.6], [22.6, 14.6]], '#6f7f99'); for (const a of [22.4, 33]) { b.box(a, 6.4, 2.6, 8, '#d9e2f3'); b.box(a, 12, 2.6, 2.4, '#aebad0'); } b.poly([[29, 7.6], [31, 10.4], [29, 13.2], [27, 10.4]], '#ffd36b'); }
  if (n === 2) { mirror((X) => { b.shape([[X(1.4), 6.6], [X(5), 6], [X(8.6), 3.6], [X(8.6), 17], [X(5), 14.6], [X(1.4), 14]], s.m); b.poly([[X(6.4), 5.6], [X(8.6), 3.8], [X(8.6), 16.8], [X(6.4), 15]], s.l); b.line([X(4.6), 6.6], [X(4.6), 14], 0.6, s.d); }, 29); b.ball(29, 10.2, 2.8, 4.4, '#2f3f7a', '#3f6fc4', '#bcd4ff'); b.line([29, 7.6], [29, 12.8], 0.5, '#ffd36b'); b.line([27.6, 9.4], [30.4, 9.4], 0.5, '#ffd36b'); }
  if (n === 3) { b.shape([[23, 14.6], [20.6, 11], [22.4, 5.6], [27, 6.4], [28.6, 1.6], [31, 5.6], [36, 4], [35.4, 8.6], [38, 12], [34, 15.6], [29, 14]], s.m); b.poly([[29, 9], [35.4, 8.6], [38, 12], [34, 15.6], [29, 14], [23, 14.6]], s.d); b.line([23.6, 7.6], [27.6, 9.6], 0.6, '#fff'); b.line([28.8, 4], [29, 9], 0.5, '#fff'); b.line([29, 9], [34, 7], 0.34, '#fff'); for (const [a, c] of [[19.4, 6], [38.4, 6.4]] as P[]) b.box(a, c, 0.9, 0.9, '#fff'); }
  if (n === 4) { flame(b, 24.4, 6.4, 4.4); flame(b, 29, 5.6, 5.6); flame(b, 33.6, 6.4, 4.4); b.shape([[22, 7], [36, 7], [37, 10], [35.6, 15], [22.4, 15], [21, 10]], '#4a3038'); b.line([22.4, 9], [26, 11], 0.9, '#ff7a2a'); b.line([26, 11], [28, 8.6], 0.9, '#ffb02e'); b.line([28, 8.6], [31.4, 12.6], 0.9, '#ffe680'); b.line([31.4, 12.6], [35.8, 10], 0.9, '#ff7a2a'); b.line([26, 11], [26.6, 14.6], 0.7, '#ff7a2a'); }
  if (n === 5) { mirror((X) => { b.shape([[X(4), 7], [X(10), 4.6], [X(7.4), 9]], '#ece8f4'); b.shape([[X(4), 11], [X(10), 14.4], [X(4), 14]], '#ece8f4'); b.line([X(2), 17], [X(4.6), 20], 0.7, '#8f9ab0'); b.ball(X(5), 21, 1.2, 1.2, '#3a2f55', '#7a4fc0', '#d9c4ff'); }, 29); b.shape([[27.4, 5], [29, 0.8], [30.6, 5]], '#ece8f4'); skull(b, 29, 9.8, 5.2); b.box(26.4, 14.2, 5.2, 1.4, '#ece8f4'); for (const a of [27.4, 29, 30.6]) b.box(a - 0.17, 14, 0.34, 1.6, INKLINE); }
}
// ---- bows: `r` is half their height, `curl` how far the tips turn forward ----
function bow(b: Brush, n: number, r: number, pull: number, far: boolean): void {
  const s = STUFF[n]!, X = 30, Y = 21.5, curl = far ? [0, 0.6, 1.4, 0.4, 1.2, 2][n]! : [0.4, 2.2, 2.6, 1.4, 2.8, 1.6][n]!, thick = far ? 1.3 : 1.15, pts: P[] = [];
  for (let k = 0; k <= 16; k++) { const a = -1.25 + (k / 16) * 2.5, tip = Math.max(0, Math.abs(a) - 0.8) / 0.45; pts.push([X - r * 0.55 + Math.cos(a) * r * 0.85 + tip * tip * curl - pull * 0.12 * Math.abs(a), Y + Math.sin(a) * r]); }
  const top = pts[0]!, low = pts.at(-1)!, at = (k: number, d: number): P => pts[8 + d * k]!;
  const both = (f: (d: number, p: (k: number) => P) => void): void => { for (const d of [-1, 1]) f(d, (k) => at(k, d)); };
  // What stands out from the limbs lies behind them
  if (n === 2) both((d, p) => { const [a, c] = p(5); b.shape([[a, c], [a + 4.4, c + d * 0.4], [a + 3, c + d * 2], [a + 3.6, c + d * 3.6], [a, c + d * 3]], '#fff3c4'); });
  if (n === 3) both((d, p) => { for (const k of far ? [2, 4, 6] : [3, 6]) { const [a, c] = p(k); b.shape([[a - 0.4, c - 0.9], [a + 3.6, c + d * 1.4], [a - 0.4, c + 0.9]], '#d5f4ff'); } });
  if (n === 4) both((d, p) => { for (const k of far ? [3, 5, 7] : [4, 7]) { const [a, c] = p(k); b.shape([[a, c - 1], [a + 2.6, c - 1 + d * 0.6], [a + 4.6, c + d * 3.2], [a + 1.4, c + d * 1.8]], k % 2 ? '#ffb02e' : '#ff5a2a'); } });
  if (n === 5) both((d, p) => { for (const k of far ? [2, 4, 6] : [3, 5]) { const [a, c] = p(k); b.line([a, c], [a + 3, c + d * 1.6], 1.5, INKLINE); b.line([a, c], [a + 3, c + d * 1.6], 0.8, '#ece8f4'); } });
  const wood = [s.m, far ? '#6f8a4a' : '#a9743a', s.m, s.m, s.d, '#ece8f4'][n]!, light = [s.l, far ? '#c9e08a' : '#e0b070', s.l, s.l, '#ffb02e', '#fff'][n]!;
  for (const [w, c] of [[thick + 1, INKLINE], [thick, wood]] as [number, string][]) pts.slice(1).forEach((p, i) => b.line(pts[i]!, p, w, c)); pts.slice(1).forEach((p, i) => b.line([pts[i]![0] - 0.3, pts[i]![1]], [p[0] - 0.3, p[1]], 0.34, light));
  if (n === 0) both((d, p) => { const [a, c] = p(4); b.line([a, c], [a + 1.6, c + d * -1.4], 0.6, s.d); if (far) b.oval(a + 2.2, c - d * 1.8, 1, 0.7, '#6cc256'); });
  if (n === 1) for (const p of [top, low]) b.oval(p[0], p[1], 0.9, 0.9, '#cfd8ea'); if (n === 2) for (const p of [top, low]) b.oval(p[0], p[1], 1, 1, '#3f6fc4');
  const grip = pts[8]!; b.line([grip[0], Y - 1.8], [grip[0], Y + 1.8], thick + 0.9, INKLINE); b.line([grip[0], Y - 1.6], [grip[0], Y + 1.6], thick + 0.4, s.h); if (n === 5) skull(b, grip[0] + 0.8, Y - 3, 1.8); if (n === 3) gem(b, grip[0] + 0.4, Y - 3, 0.9, '#fff');
  const hold: P = [Math.min(top[0], low[0]) - pull, Y], cord = ['#fff3dc', '#fff3dc', '#fff3c4', '#d5f4ff', '#ffe680', '#d9c4ff'][n]!; b.line(top, hold, 0.4, cord); b.line(hold, low, 0.4, cord);
  if (pull > 0.4) { const tip = X + r * 0.45; b.line(hold, [tip, Y], 0.8, n > 2 ? s.m : '#8a5a30'); b.poly([[tip, Y - 0.9], [tip + 2, Y], [tip, Y + 0.9]], n > 1 ? s.l : '#e8eefc'); b.ball(hold[0], Y + 0.4, 1.2, 1.2, '#c9ac7c', '#f3e4c4', '#fff'); }
}
// ---- crossbows ----
function cross(b: Brush, n: number, t: number): void {
  const s = STUFF[n]!, loaded = t < 0.42 || t > 1.3, back = loaded ? 3.4 : 0, limb = ['#8a5a30', '#aebad0', s.m, s.m, s.d, '#ece8f4'][n]!, tip = [s.l, '#e8eefc', s.l, '#fff', '#ffb02e', '#fff'][n]!, stock = ['#a9743a', '#8a5a30', '#2f4f9a', '#6f5a9a', '#5a2228', '#3a2f55'][n]!;
  b.shape([[22.6, 22.6], [38, 21], [38, 23.2], [30, 24.4], [25, 27.4], [22.6, 26.6]], stock); b.line([24, 23.2], [37.4, 21.6], 0.4, [s.l, '#d6a870', '#ffd36b', '#d5f4ff', '#ff7a2a', '#c99bff'][n]!);
  const arms = (x: number, long: number): void => { for (const d of [-1, 1]) { const mid: P = [x - 2, 22 + d * long * 0.62], end: P = [x - 4.6, 22 + d * long]; b.line([x, 22], mid, 1.9, INKLINE); b.line(mid, end, 1.7, INKLINE); b.line([x, 22], mid, 1.1, limb); b.line(mid, end, 0.9, tip); if (n === 3) { b.shape([[mid[0], mid[1] - 0.8], [mid[0] + 3.4, mid[1] + d], [mid[0], mid[1] + 0.8]], '#d5f4ff'); } if (n === 4) b.shape([[end[0] - 0.6, end[1]], [end[0] + 1.6, end[1] + d * 3], [end[0] + 1.6, end[1]]], '#ffb02e'); if (n === 5) { b.line(mid, [mid[0] + 2.6, mid[1] + d * 1.4], 0.8, '#ece8f4'); } b.line(end, [32 - back, 22], 0.4, '#fff3dc'); } };
  arms(36.4, [6, 7.4, 8, 8.4, 8, 8.6][n]!); if (n === 2) arms(33.4, 5.6);
  if (n === 0) { for (const a of [25, 28]) b.line([a, 22.6], [a, 25], 0.7, '#f3e4c4'); } if (n === 2) b.ball(29, 23, 1.2, 1.2, '#b8860f', '#ffd36b', '#fff'); if (n === 3) gem(b, 28, 21, 1.3, '#d5f4ff');
  if (n === 4) { b.shape([[36, 19.6], [40, 18.6], [42.4, 20.6], [39.6, 21.6], [42, 23.4], [36.4, 24.4]], '#c2331a'); b.box(38, 19.6, 0.9, 0.9, '#ffe680'); b.shape([[36, 19.6], [33.4, 17.4], [37.4, 19]], '#f3e4c4'); } if (n === 5) skull(b, 37.8, 21.8, 2.3);
  if (loaded) { b.line([29, 21.4], [39, 20.6], 1, n > 2 ? s.d : '#59627a'); b.poly([[39, 19.4], [41.4, 20.4], [39, 21.8]], tip); }
}
// ---- wands ----
function wand(b: Brush, n: number, t: number): void {
  const s = STUFF[n]!, big = t > 0.1 && t < 0.4 ? 1.3 : 1, X = 32, Y = 13.4; b.line([28.6, 27], [31.6, 14.6], 1.9, INKLINE); b.line([28.6, 27], [31.6, 14.6], 1.2, s.h); b.line([28.4, 26], [31.2, 15], 0.34, s.k);
  if (n === 0) { b.shape([[31.6, 15], [33.4, 10], [37, 9.6], [36, 13], [33, 14.8]], '#6cc256'); b.line([32.4, 14], [36, 10.4], 0.34, '#c9f07a'); b.shape([[31.4, 15], [27.6, 13.6], [28, 10.6], [30.8, 12]], '#4fa048'); b.oval(30, 20.6, 0.8, 0.6, '#6cc256'); }
  if (n === 1) { b.shape([[X, Y + 0.6 - 3.4 * big], [X + 0.9, Y - 0.4], [X + 3 * big, Y - 0.2], [X + 1, Y + 1], [X + 1.4, Y + 3.6], [X - 0.2, Y + 1.8], [X - 2.6, Y + 2.8], [X - 1.4, Y + 0.6], [X - 3, Y - 1.4], [X - 0.8, Y - 0.8]], '#ffe680'); b.box(X - 0.5, Y - 0.4, 1, 1, '#fff'); }
  if (n === 2) { b.oval(X, Y - 1.4, 4.4 * big, 4.4 * big, INKLINE); b.oval(X, Y - 1.4, 3.8 * big, 3.8 * big, s.m); b.oval(X + 1.6, Y - 2.4, 3 * big, 3 * big, INKLINE); b.layer('destination-out', () => b.oval(X + 2.2, Y - 2.8, 2.7 * big, 2.7 * big, '#000')); gem(b, X + 2, Y - 2.4, 1, '#3f6fc4', '#bcd4ff'); for (const [k, c] of [[29.6, 22.6], [30.4, 19]] as P[]) b.line([k - 0.8, c], [k + 0.8, c + 0.3], 0.6, s.m); }
  if (n === 3) { for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3 + 0.26, e: P = [X + Math.cos(a) * 4.4 * big, Y - 1 + Math.sin(a) * 4.4 * big]; b.line([X, Y - 1], e, 1.5, INKLINE); } for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3 + 0.26, e: P = [X + Math.cos(a) * 4.4 * big, Y - 1 + Math.sin(a) * 4.4 * big]; b.line([X, Y - 1], e, 0.7, s.m); b.oval(e[0], e[1], 0.7, 0.7, '#fff'); } gem(b, X, Y - 1, 1, '#d5f4ff'); }
  if (n === 4) { flame(b, X, Y + 1.4, 7.4 * big); b.ball(X, Y + 1.4, 1.5, 1.2, '#8f2430', '#e0473f', '#ffb0a8'); b.shape([[30.6, 17.4], [26.6, 16], [28.4, 19.4], [30.2, 19.6]], '#ff5a2a'); }
  if (n === 5) { mirror((D) => b.shape([[D(1), Y - 1], [D(4.4), Y - 5], [D(4), Y + 0.6], [D(1), Y + 1.4]], s.d), X); b.ball(X, Y - 1, 2.8 * big, 2.8 * big, '#b9b2cc', '#ffffff', '#fff'); b.oval(X + 0.4, Y - 1, 1.6, 1.6, s.d); b.oval(X + 0.5, Y - 1, 0.7, 1.2, INKLINE); b.box(X - 0.4, Y - 2, 0.5, 0.5, '#fff'); }
}
// ---- staffs ----
function staff(b: Brush, n: number, t: number): void {
  const s = STUFF[n]!, hot = t > 0.2 && t < 1; haft(b, [29, 31], [29, 10], s);
  if (n === 0) { const pts: P[] = [[29, 11], [28.6, 7], [30, 4], [33, 3.2], [35, 5.2], [34, 7.6], [31.8, 7]]; for (const [w, c] of [[2.3, INKLINE], [1.5, s.h]] as [number, string][]) pts.slice(1).forEach((p, i) => b.line(pts[i]!, p, w, c)); b.oval(27.4, 12, 1.4, 0.9, '#6cc256'); b.oval(30.8, 15.4, 1.2, 0.8, '#6cc256'); b.ball(32.4, 6, hot ? 1.5 : 1, hot ? 1.5 : 1, '#4fa048', '#c9f07a', '#fff'); }
  if (n === 1) { mirror((X) => b.shape([[X(0.6), 12], [X(4), 9.4], [X(3.8), 5], [X(2.4), 8.4], [X(0.6), 9.8]], '#8a5a30'), 29); b.ball(29, 5.6, hot ? 3.2 : 2.6, hot ? 3.4 : 2.8, '#2a6f99', hot ? '#d5f4ff' : '#55b4dd', '#fff'); }
  if (n === 2) { for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, q = a + 0.24, w = a - 0.24; b.shape([[29 + Math.cos(w) * 3.4, 6 + Math.sin(w) * 3.4], [29 + Math.cos(a) * 7, 6 + Math.sin(a) * 7], [29 + Math.cos(q) * 3.4, 6 + Math.sin(q) * 3.4]], k % 2 ? '#ffb02e' : s.m); } b.ball(29, 6, 3.6, 3.6, s.d, s.m, s.l); b.oval(29, 6, 1.7, 1.7, hot ? '#fff' : '#3f6fc4'); }
  if (n === 3) { b.ball(29, 7.4, 3, 3, '#2f7aa8', '#55b4dd', '#d5f4ff'); for (const [a, c, r] of [[29, 1.6, 1.9], [24.6, 4.6, 1.4], [33.4, 4.6, 1.4], [23.6, 10.4, 1], [34.4, 10.4, 1]] as [number, number, number][]) gem(b, a, c, r, hot ? '#fff' : '#bdeeff'); mirror((X) => b.line([X(0.6), 12.4], [X(3), 11], 0.9, s.m), 29); }
  if (n === 4) { mirror((X) => { b.shape([[X(1), 10], [X(4), 9], [X(8.4), 3.4], [X(8.2), 7], [X(9.4), 8], [X(7), 10.4], [X(7.4), 12.2], [X(3.6), 12.6], [X(1), 12.4]], '#ff5a2a'); b.line([X(2.4), 11], [X(7), 7], 0.8, '#ffb02e'); }, 29); flame(b, 29, 9.6, hot ? 9 : 7); b.ball(29, 10.4, 1.7, 1.7, '#8f2430', '#e0473f', '#ffb0a8'); }
  if (n === 5) { b.shape([[29, 4], [24.4, 3.2], [20.6, 5.4], [18.4, 9.4], [18.4, 14], [21.4, 9.8], [25, 8.2], [29, 9]], s.m); b.poly([[29, 7], [24, 6.6], [20.4, 9], [18.4, 14], [21.4, 9.8], [25, 8.2], [29, 9]], s.d); b.line([28, 4.6], [24.4, 4.2], 0.34, '#fff'); b.line([24.4, 4.2], [20.6, 7], 0.34, '#fff'); b.shape([[30, 5], [33.6, 3], [32, 8]], s.d); skull(b, 29.2, 7, hot ? 2.7 : 2.3); }
}
// ---- spheres ----
function sphere(b: Brush, n: number, t: number, clock: number): void {
  const s = STUFF[n]!, x = 32, y = 16 - along(t, [0, 0], [0.4, 4], [1.1, 4], [1.5, 0]) + Math.sin(clock * 3) * 0.5, r = along(t, [0, 3.6], [0.5, 4.6], [1.1, 4.6], [1.4, 3.6]);
  const round = (front: boolean, count: number, far: number, c: string, z = 0.9): void => { for (let k = 0; k < count; k++) { const a = clock * 3 + (k * 2 * Math.PI) / count; if (Math.sin(a) >= 0 === front) b.box(x + Math.cos(a) * (r + far) - z / 2, y + Math.sin(a) * 2, z, z, c); } };
  if (n === 0) { b.ball(x, y, r, r * 0.9, '#5f6a72', '#8f9a9e', '#d9e2e0'); b.oval(x - r * 0.3, y - r * 0.6, r * 0.6, r * 0.35, '#6cc256'); b.oval(x + r * 0.5, y + r * 0.2, r * 0.3, r * 0.24, '#4fa048'); b.line([x - r * 0.4, y + r * 0.4], [x + r * 0.1, y + r * 0.1], 0.4, '#c9f07a'); b.line([x + r * 0.1, y + r * 0.1], [x, y + r * 0.6], 0.4, '#c9f07a'); }
  if (n === 1) { round(false, 6, 2.6, '#bdf3ff'); b.ball(x, y, r, r, '#1f6f8f', '#3fc0d8', '#e6ffff'); b.oval(x + 0.8, y + 1, r * 0.45, r * 0.3, '#8ff0f0'); round(true, 6, 2.6, '#fff'); }
  if (n === 2) { b.ball(x, y, r * 0.6, r * 0.6, '#2f4f9a', '#3f6fc4', '#bcd4ff'); for (const [w, c] of [[1.3, INKLINE], [0.7, s.m]] as [number, string][]) for (const lean of [clock * 1.4, clock * 1.4 + 1.6]) for (let k = 0; k < 28; k++) { const at = (j: number): P => { const a = (j / 28) * 2 * Math.PI, u = Math.cos(a) * (r + 1.4), v = Math.sin(a) * (r + 1.4) * 0.34; return [x + u * Math.cos(lean) - v * Math.sin(lean), y + u * Math.sin(lean) + v * Math.cos(lean)]; }; b.line(at(k), at(k + 1), w, c); } }
  if (n === 3) { round(false, 4, 3, '#fff', 1); const a = r * 1.15; b.shape([[x, y - a * 1.2], [x + a, y - a * 0.4], [x + a * 0.8, y + a * 0.7], [x, y + a * 1.2], [x - a * 0.8, y + a * 0.7], [x - a, y - a * 0.4]], s.m); b.poly([[x, y - a * 1.2], [x + a, y - a * 0.4], [x + a * 0.2, y]], '#d5f4ff'); b.poly([[x + a * 0.2, y], [x + a, y - a * 0.4], [x + a * 0.8, y + a * 0.7], [x, y + a * 1.2]], s.d); b.line([x - a, y - a * 0.4], [x + a * 0.2, y], 0.34, '#fff'); b.line([x + a * 0.2, y], [x, y + a * 1.1], 0.34, '#fff'); round(true, 4, 3, '#d5f4ff', 1); }
  if (n === 4) { for (let k = 0; k < 9; k++) { const a = (k * 2 * Math.PI) / 9 + clock * 0.7, h = r + 2.2 + Math.sin(clock * 6 + k * 2) * 0.9; b.shape([[x + Math.cos(a - 0.3) * r * 0.9, y + Math.sin(a - 0.3) * r * 0.9], [x + Math.cos(a) * h, y + Math.sin(a) * h], [x + Math.cos(a + 0.3) * r * 0.9, y + Math.sin(a + 0.3) * r * 0.9]], k % 2 ? '#ff5a2a' : '#ffb02e'); } b.ball(x, y, r, r, '#ff7a2a', '#ffb02e', '#fff3a0'); b.oval(x + r * 0.35, y + r * 0.3, r * 0.3, r * 0.2, '#ff7a2a'); }
  if (n === 5) { const ring = (front: boolean): void => { for (let k = 0; k < 40; k++) { const a = (k / 40) * 2 * Math.PI; if (Math.sin(a) >= 0 === front) { const p: P = [x + Math.cos(a) * (r + 2.6), y + Math.sin(a) * 1.9 - Math.cos(a) * 1.2]; b.oval(p[0], p[1], 0.7, 0.6, (k + Math.floor(clock * 12)) % 6 < 2 ? '#fff' : k % 2 ? '#c99bff' : '#ff9ae0'); } } }; ring(false); b.oval(x, y, r + 0.5, r + 0.5, '#7a4fc0'); b.oval(x, y, r, r, '#150f26'); b.oval(x - r * 0.3, y - r * 0.4, r * 0.3, r * 0.16, '#5a3a9a'); ring(true); }
}

// ---- how they attack ----
/** `far` runs from where the ghost stands (0) to right before the monster (1); `up` is pixels off the ground; `turn` is the weapon's. */
export type Pose = { far: number; up: number; turn: number };
/** `hits` are the moments it strikes, in seconds. `miss` leaves out what flies off a monster that is hit. */
export type Arm = { time: number; hits: number[]; pose: (t: number) => Pose; draw: (b: Brush, tier: number, t: number, clock: number) => void; behind?: (b: Brush, tier: number) => void; fx: (g: Ctx, t: number, from: P, to: P, tier: number, miss: boolean, clock: number) => void };
const still = (): Pose => ({ far: 0, up: 0, turn: 0 });
const dot = (g: Ctx, x: number, y: number, s: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s); };
const burst = (g: Ctx, [x, y]: P, t: number, cs: string[], n: number, far: number, miss: boolean): void => { if (miss || t < 0 || t > 0.4) return; const q = t / 0.4; for (let k = 0; k < n; k++) { const a = (k * 2 * Math.PI) / n + 0.3, r = 8 + far * q * (k % 3 ? 1 : 0.6); dot(g, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, q < 0.5 ? 5 : 3, cs[k % cs.length]!); } };
const cut = (g: Ctx, [x, y]: P, t: number, r: number, from: number, to: number, c: string): void => { if (t < 0 || t > 0.28) return; const q = clamp(t / 0.14); g.globalAlpha = t > 0.14 ? 1 - (t - 0.14) / 0.14 : 1; for (let k = 0; k <= 34 * q; k++) { const p = k / 34, a = from + (to - from) * p, w = Math.sin(p * Math.PI) * 9 + 2; for (let j = 0; j < w; j += 3) dot(g, x + Math.cos(a) * (r - j), y + Math.sin(a) * (r - j), 4, j < 4 ? '#fff' : c); } g.globalAlpha = 1; };
/** An arrow from the bow to the monster, for `time` seconds. */
const fly = (g: Ctx, t: number, time: number, from: P, to: P, rise: number, long: number, tier: number, trail: boolean): void => {
  if (t < 0 || t > time) return; const s = STUFF[tier]!, at = (q: number): P => [from[0] + (to[0] - from[0]) * q, from[1] + (to[1] - from[1]) * q - Math.sin(q * Math.PI) * rise], q = t / time, p = at(q), n = at(q + 0.03), a = Math.atan2(n[1] - p[1], n[0] - p[0] || 1);
  if (trail || tier > 2) for (let k = 1; k < 16; k++) { const b = at(Math.max(0, q - k * 0.025)); g.globalAlpha = 1 - k / 16; dot(g, b[0], b[1], 4, s.s[k % 2]!); } g.globalAlpha = 1;
  for (let k = 0; k < long; k += 2) dot(g, p[0] - Math.cos(a) * k, p[1] - Math.sin(a) * k, 3, k < 5 ? s.l : k > long - 8 ? s.g : tier > 2 ? s.m : '#8a5a30');
};
export const tint = (n: number): [string, string] => STUFF[n]!.s;
export const ARM: Record<ArmKey, Arm> = {
  sword: { time: 1.3, hits: [0.5], draw: (b, n) => sword(b, n), behind: (b, n) => shield(b, n),
    pose: (t) => ({ far: along(t, [0.1, 0], [0.42, 1], [0.75, 1], [1.2, 0]), up: 0, turn: along(t, [0, 0], [0.3, -1.1], [0.42, -1.1], [0.54, 1.5], [0.8, 1.3], [1.1, 0]) }),
    fx: (g, t, _f, to, n, miss) => { cut(g, [to[0] - 26, to[1]], t - 0.44, 48, -1.5, 1.2, tint(n)[0]); burst(g, to, t - 0.5, ['#fff', ...tint(n)], 10, 34, miss); } },
  axe: { time: 1.6, hits: [0.72], draw: (b, n) => axe(b, n),
    pose: (t) => ({ far: along(t, [0.2, 0], [0.7, 1], [1.05, 1], [1.5, 0]), up: t < 0.2 || t > 0.7 ? 0 : Math.sin(((t - 0.2) / 0.5) * Math.PI) * 74, turn: along(t, [0, 0], [0.22, -1.2], [0.6, -1.5], [0.72, 1.7], [1.1, 1.6], [1.45, 0]) }),
    fx: (g, t, _f, to, n, miss) => { cut(g, [to[0] - 34, to[1] - 10], t - 0.62, 62, -2.2, 0.9, tint(n)[0]); burst(g, to, t - 0.72, ['#fff', ...tint(n)], 18, 60, miss); if (t > 0.72 && t < 1.1) for (let k = 0; k < 14; k++) dot(g, to[0] - 40 + k * 6, to[1] + 62 + ((k * 7) % 5) - (k % 3) * 40 * Math.sin(((t - 0.72) / 0.38) * Math.PI) * 0.4, 5, k % 2 ? '#a9825c' : '#6a4f38'); } },
  hammer: { time: 1.7, hits: [0.95], draw: (b, n) => hammer(b, n),
    pose: (t) => ({ far: along(t, [0.1, 0], [0.8, 1], [1.2, 1], [1.6, 0]), up: t > 0.75 && t < 0.95 ? Math.sin(((t - 0.75) / 0.2) * Math.PI) * 26 : 0, turn: t < 0.8 ? ease(t / 0.8) * Math.PI * 4 - 0.6 * ease(t / 0.8) : along(t, [0.8, -0.6], [0.95, 1.6], [1.25, 1.5], [1.6, 0]) }),
    fx: (g, t, _f, to, n, miss) => { const q = (t - 0.95) / 0.5; if (q > 0 && q < 1) { g.globalAlpha = 1 - q; for (let k = 0; k < 28; k++) { const a = (k * Math.PI) / 14; dot(g, to[0] + Math.cos(a) * (16 + q * 70), to[1] + 64 + Math.sin(a) * (4 + q * 15), 5, k % 2 ? '#fff' : tint(n)[0]); } g.globalAlpha = 1; } burst(g, to, t - 0.95, ['#fff', ...tint(n)], 14, 50, miss); } },
  short: { time: 1.3, hits: [0.5, 0.82], pose: still, draw: (b, n, t) => bow(b, n, 6.6, t <= 0 ? 0 : t < 0.28 ? 3.4 * ease(t / 0.24) : t < 0.36 ? 0 : t < 0.6 ? 3.4 * ease((t - 0.36) / 0.2) : 0, false),
    fx: (g, t, from, to, n, miss) => { const two: P = [to[0] + 8, to[1] + 16]; fly(g, t - 0.28, 0.22, from, to, 14, 22, n, false); fly(g, t - 0.6, 0.22, [from[0], from[1] + 4], two, 14, 22, n, false); burst(g, to, t - 0.5, ['#fff', ...tint(n)], 8, 26, miss); burst(g, two, t - 0.82, ['#fff', ...tint(n)], 8, 26, miss); } },
  long: { time: 1.6, hits: [0.95], draw: (b, n, t) => bow(b, n, 11.4, t > 0 && t < 0.8 ? 5.4 * ease(t / 0.6) : 0, true), pose: (t) => ({ far: 0, up: 0, turn: along(t, [0, 0], [0.5, -0.1], [0.8, -0.1], [0.86, 0.12], [1.1, 0]) }),
    fx: (g, t, from, to, n, miss, clock) => { if (t > 0.35 && t < 0.8) for (let k = 0; k < 6; k++) { const a = clock * 3 + k; dot(g, from[0] + 14 + Math.cos(a) * 32 * (0.8 - t), from[1] + Math.sin(a) * 32 * (0.8 - t), 3, tint(n)[0]); } fly(g, t - 0.8, 0.15, from, to, 4, 34, n, true); burst(g, to, t - 0.95, ['#fff', ...tint(n)], 18, 58, miss); } },
  cross: { time: 1.6, hits: [0.52], draw: (b, n, t) => cross(b, n, t), pose: (t) => ({ far: along(t, [0.4, 0], [0.46, -0.07], [0.9, 0]), up: 0, turn: along(t, [0, 0], [0.4, 0], [0.45, -0.35], [0.7, 0], [0.9, 0.35], [1.3, 0.35], [1.5, 0]) }),
    fx: (g, t, from, to, n, miss) => { fly(g, t - 0.42, 0.1, [from[0] + 24, from[1]], to, 0, 20, n, true); burst(g, to, t - 0.52, ['#fff', ...tint(n)], 16, 44, miss); } },
  wand: { time: 1.4, hits: [0.72, 0.86, 1], draw: (b, n, t) => wand(b, n, t), pose: (t) => ({ far: 0, up: 0, turn: along(t, [0, 0], [0.18, -0.9], [0.32, 0.7], [0.5, 0.5], [0.9, 0]) }),
    fx: (g, t, from, to, n, miss) => { for (let k = 0; k < 3; k++) { const c = [tint(n)[0], '#fff', tint(n)[1]][k]!, start = 0.3 + k * 0.14, end: P = [to[0] - 8 + k * 10, to[1] - 14 + k * 14], q = (t - start) / 0.42; if (q >= 0 && q <= 1) for (let j = 0; j < 14; j++) { const p = clamp(q - j * 0.022), side = Math.sin(p * Math.PI) * (k - 1 || 0.35) * 40; g.globalAlpha = 1 - j / 14; dot(g, from[0] + (end[0] - from[0]) * p, from[1] - 12 + (end[1] - from[1] + 12) * p + side, j ? 4 : 8, j ? c : '#fff'); } g.globalAlpha = 1; burst(g, end, t - start - 0.42, ['#fff', c], 9, 28, miss); } } },
  staff: { time: 1.7, hits: [0.85], draw: (b, n, t) => staff(b, n, t), pose: (t) => ({ far: 0, up: along(t, [0.1, 0], [0.5, 16], [0.85, 16], [1, 0]), turn: along(t, [0, 0], [0.4, -0.25], [0.8, -0.25], [0.9, 0.3], [1.3, 0]) }),
    fx: (g, t, from, to, n, miss, clock) => {
      const [a1, a2] = tint(n), sky = Math.max(12, to[1] - 128), drop = to[1] + 10 - sky - 12;
      if (t > 0.25 && t < 0.85) for (let k = 0; k < 10; k++) { const q = (t * 2.2 + k / 10) % 1, a = k * 2.4; dot(g, from[0] + 2 + Math.cos(a) * 34 * (1 - q), from[1] - 52 + Math.sin(a) * 30 * (1 - q), 3, k % 2 ? '#fff' : a1); }
      if (t > 0.35 && t < 1.25) { g.globalAlpha = clamp((t - 0.35) * 4) * clamp((1.25 - t) * 5); for (const [a, c, r] of [[-26, 4, 14], [-8, -4, 19], [14, 0, 17], [30, 6, 12], [2, 8, 20]] as [number, number, number][]) ell(g, to[0] + a, sky + c, r * 1.3, r * 0.7, a % 4 ? '#4a4566' : '#5f5a80'); g.globalAlpha = 1; }
      if (t > 0.85 && t < 1.12 && Math.floor(clock * 22) % 3) { const pts: P[] = [[to[0], sky + 12]]; for (let k = 1; k <= 7; k++) pts.push([to[0] + (k < 7 ? ((k * 37 + Math.floor(clock * 22) * 13) % 34) - 17 : 0), sky + 12 + (k / 7) * drop]); for (const [w, c] of [[11, a2], [7, a1], [3, '#fff']] as [number, string][]) pts.slice(1).forEach(([a, c2], i) => { const [p, q] = pts[i]!; for (let s = 0; s <= 1; s += 0.08) dot(g, p + (a - p) * s, q + (c2 - q) * s, w, c); }); }
      burst(g, [to[0], to[1] + 8], t - 0.87, ['#fff', a1, a2], 18, 60, miss); } },
  sphere: { time: 1.6, hits: [0.62, 0.82, 1.02], draw: (b, n, t, clock) => sphere(b, n, t, clock), pose: (t) => ({ far: 0, up: along(t, [0, 0], [0.4, 8], [1.1, 8], [1.4, 0]), turn: 0 }),
    fx: (g, t, from, to, n, miss) => { if (t < 0.5) return; const [a1, a2] = tint(n); if (t < 1.15) { const x = from[0] + 12, y = from[1] - 34, m = 60, wide = 1 - Math.abs(t - 0.82) / 0.42, reach = clamp((t - 0.5) / 0.12); for (const [w, c] of [[13, a2], [8, a1], [3, '#fff']] as [number, string][]) for (let k = 0; k <= m * reach; k++) { const q = k / m; dot(g, x + (to[0] - x) * q, y + (to[1] - y) * q + Math.sin(q * 20 - t * 40) * 3, Math.max(2, w * (0.4 + 0.6 * wide)), c); } } for (const h of [0.62, 0.82, 1.02]) burst(g, to, t - h, ['#fff', a1], 10, 34, miss); } },
};
