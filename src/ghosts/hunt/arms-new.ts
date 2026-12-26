/** The weapons of the Rogue, the Cleric, the Bard, the Monk and the Paladin, each in six tiers and with an attack of its own (arms.ts has the others). */
import { ell, INKLINE, type Brush, type Ctx, type P } from './brush';
import type { Arm } from './arms';
import type { NewArm } from './classes';
import { along, bar, burst, clamp, cut, dot, ease, faded, flame, gem, haft, mirror, range, skull, some, STUFF, tint } from './stuff';

const PI = Math.PI, HAND: P = [28.6, 24.6], RIM = INKLINE;
/** A blade: its shape, and the half in the shade right of `at`. */
const blade = (b: Brush, pts: P[], n: number, at: number): void => { const s = STUFF[n]!; b.shape(pts, s.m); b.poly(pts.map(([a, c]): P => [Math.max(a, at), c]), s.d); };
/** A bar with its dark edge. */
const rod = (b: Brush, from: P, to: P, w: number, c: string): void => { b.line(from, to, w + 0.8, RIM); b.line(from, to, w, c); };
const grip = (b: Brush, x: number, from: number, to: number, n: number): void => { const s = STUFF[n]!; rod(b, [x, from], [x, to], 1.3, s.h); b.ball(x, to + 1, 0.9, 0.9, s.d, s.g, s.l); };
/** The sign of a tier where a weapon has its heart: a peg, a rivet, a stone, ice, embers, a skull. */
const heart = (b: Brush, n: number, x: number, y: number, r = 1.4): void => {
  if (n === 0) b.oval(x, y, r * 0.5, r * 0.5, '#75502c'); if (n === 1) b.ball(x, y, r * 0.6, r * 0.6, '#59627a', '#aebad0', '#fff'); if (n === 2) b.ball(x, y, r * 0.8, r * 0.8, '#2f3f7a', '#3f6fc4', '#bcd4ff');
  if (n === 3) gem(b, x, y, r * 0.8, '#d5f4ff'); if (n === 4) b.ball(x, y, r * 0.9, r * 0.9, '#8f2430', '#ffb02e', '#fff3a0'); if (n === 5) skull(b, x, y, r * 1.2);
};

// ---- Rogue ----
const DAGGER: P[][] = [[[-1.2, 21.4], [-1.4, 15.4], [0, 12.6], [1.4, 15.4], [1.2, 21.4]], [[-1.2, 21.4], [-1.5, 15.4], [-0.8, 13.6], [0.2, 10], [1.4, 14], [1.2, 21.4]], [[-1.2, 21.4], [-2.2, 18.8], [-0.8, 16.6], [-2, 13.8], [-0.2, 8.8], [1.8, 13], [0.6, 15.8], [2.2, 18.4], [1.2, 21.4]],
  [[-1.4, 21.4], [-3, 17.8], [-1.3, 17.2], [-2, 12.6], [0.4, 7.8], [2, 12.2], [1.3, 14.8], [3, 16.4], [1.4, 21.4]], [[-1.4, 21.4], [-2.4, 17.4], [-0.8, 15.4], [-1.6, 12], [1.8, 6.8], [1.4, 11.2], [3, 13.8], [1.6, 17], [1.6, 21.4]], [[-1.2, 21.4], [-2, 15.6], [-0.6, 10.4], [4.2, 6.4], [2, 11.4], [1.8, 14.6], [3.2, 16], [1.6, 17.6], [1.4, 21.4]]];
const dagger = (x: number) => (b: Brush, n: number): void => {
  const s = STUFF[n]!, w = [2, 2.6, 3.4, 3, 3.2, 3][n]!; blade(b, DAGGER[n]!.map(([a, c]): P => [x + a, c]), n, x + 0.2); b.line([x - 0.6, 15], [x - 0.6, 20.4], 0.34, s.l); if (n === 4) b.line([x + 0.2, 19.6], [x + 0.9, 11], 0.6, '#ffe680'); if (n === 5) for (const c of [13, 16, 19]) b.box(x - 0.3, c, 0.9, 0.6, '#3a2f55');
  rod(b, [x - w, n ? 21 : 21.8], [x + w, 22], 1.2, n === 1 ? '#c23a35' : s.g); if (n === 2) mirror((X) => b.shape([[X(2.8), 21], [X(5), 19.4], [X(4.2), 22.4]], s.g), x); grip(b, x, 23, 26.6, n); if (n > 1) heart(b, n, x, 21.8, 1);
};
const WAKI: P[][] = [[[27.9, 21.6], [27.6, 15], [28.8, 11], [30, 11.4], [30, 21.6]], [[27.8, 21.6], [27.6, 16.6], [28.2, 12.4], [29.8, 9], [31.6, 7.6], [30.9, 11.4], [30.3, 15.4], [30.3, 21.6]], [[27.6, 21.6], [27.2, 16], [28, 11], [30.4, 6.8], [33.4, 5], [32, 10], [31, 15], [30.8, 21.6]],
  [[27.6, 21.6], [27.4, 17], [26, 15.6], [27.6, 14], [27, 11.4], [29, 9.6], [32, 4.6], [31.6, 10], [30.8, 15], [30.6, 21.6]], [[27.6, 21.6], [26.8, 17.6], [28.2, 15], [27.4, 11.6], [29.6, 9.4], [30, 6], [34, 3.2], [32.6, 8.4], [33.4, 11], [31, 14.4], [31, 21.6]], [[27.4, 21.6], [27, 15], [28.4, 9.6], [32, 5.2], [37, 4], [33.4, 8.4], [32.4, 10], [33.6, 11.6], [31.6, 13], [32.4, 15.4], [30.8, 16.8], [30.8, 21.6]]];
const wakizashi = (b: Brush, n: number): void => {
  const s = STUFF[n]!; blade(b, WAKI[n]!, n, 29.4); b.line([28.3, 20.6], [28.2, 15.6], 0.34, s.l); b.line([28.2, 15.6], [29.6, 11], 0.34, s.l); if (n === 4) { b.line([29, 20], [29, 14], 0.8, '#ffb02e'); b.line([29, 14], [31.4, 8], 0.8, '#ffb02e'); }
  if (n) { const r = [0, 2.3, 2.8, 2.6, 2.6, 2.4][n]!; b.oval(29, 22.2, r + 0.6, 1.4, RIM); b.oval(29, 22.2, r, 0.9, n === 1 ? '#ffd36b' : s.g); if (n === 3) mirror((X) => gem(b, X(2.8), 21.8, 0.9, '#d5f4ff'), 29); if (n === 4) mirror((X) => flame(b, X(2.6), 22, 3), 29); }
  rod(b, [29, 23.4], [28.8, 29.2], 1.4, ['#75502c', '#a82c33', '#2f3f7a', '#4f4480', '#5a1f28', '#3a2f55'][n]!); for (const c of [24.2, 26, 27.8]) b.box(28.6, c, 0.7, 0.7, n ? '#fff3dc' : '#dcae74'); if (n > 1) heart(b, n, 28.8, 30, 0.9);
};
const sheath = (b: Brush, n: number): void => b.layer('destination-over', () => { const c = ['#75502c', '#a82c33', '#2f3f7a', '#3f9cc8', '#5a1f28', '#3a2f55'][n]!; b.line([3.4, 31], [2, 32], 1.6, n === 1 ? '#ffd36b' : STUFF[n]!.m); b.line([8, 27.6], [2, 32], 1.6, c); b.line([8, 27.6], [2, 32], 2.4, RIM); }); // What is drawn first lies on top here
/** Throwing stars: how many points, how deep between them, how far they curl. */
const STARS: [number, number, number][] = [[3, 0.42, 0], [4, 0.34, 0], [6, 0.5, 0], [6, 0.24, 0], [5, 0.4, 0.42], [4, 0.44, 0.6]];
const starPts = (n: number, x: number, y: number, r: number, turn: number): P[] => { const [k, deep, curl] = STARS[n]!; return range(k * 2).map((i): P => { const a = turn + (i * PI) / k + (i % 2 ? -curl : 0), d = i % 2 ? r * deep : r; return [x + Math.cos(a) * d, y + Math.sin(a) * d]; }); };
const shuriken = (b: Brush, n: number, t: number): void => {
  if (t > 0.34 && t < 1.15) return; const s = STUFF[n]!, x = 30.6, y = 20.4, r = [4.2, 4.6, 4.8, 5.2, 5.2, 5.4][n]!, p = starPts(n, x, y, r, 0.3 + Math.max(0, t) * 4); b.shape(p, s.d); p.forEach((q, i) => { if (!(i % 2)) b.poly([q, p[i + 1]!, [x, y]], s.m); });
  if (n === 3) p.forEach((q, i) => { if (!(i % 2)) b.oval(q[0], q[1], 0.7, 0.7, '#fff'); }); if (n < 2) b.oval(x, y, 1.1, 1.1, RIM); else if (n === 5) skull(b, x, y, 1.7); else heart(b, n, x, y, 1.5);
};
/** A throwing star, as seen on the field. */
export const nin = (g: Ctx, x: number, y: number, r: number, turn: number, n: number): void => {
  const s = STUFF[n]!, k = STARS[n]![0], arm = (out: number, w: number, c: (i: number) => string): void => { for (const i of range(k)) { const a = turn + (i * 2 * PI) / k; bar(g, [x, y], [x + Math.cos(a) * (r + out), y + Math.sin(a) * (r + out)], (q) => (1 - q) * r * w + (out ? 3 : 1), c(i)); } };
  arm(2, 0.9, () => RIM); arm(0, 0.75, (i) => (i % 2 ? s.d : s.m)); dot(g, x, y, 3, n > 1 ? s.l : RIM);
};

// ---- Cleric ----
const mace = (b: Brush, n: number): void => {
  const s = STUFF[n]!; haft(b, [29, 30], [29, 12], s); for (const c of [22, 27]) b.line([28, c], [30, c + 0.5], 0.5, n ? s.g : s.d);
  if (n === 0) { b.shape([[27.6, 13.4], [26.2, 8], [27, 4.4], [29, 3], [31, 4.4], [31.8, 8], [30.4, 13.4]], s.m); b.poly([[29.4, 3.2], [31, 4.4], [31.8, 8], [30.4, 13.4], [29.4, 13.4]], s.d); for (const [a, c] of [[25.4, 6.4], [32.4, 5.6], [25.6, 10], [32.6, 9.6]] as P[]) b.ball(a, c, 0.7, 0.7, '#59627a', '#aebad0', '#fff'); }
  if (n === 1) { for (const d of [-1, 1]) b.shape([[29 + d, 12.6], [29 + d * 4.2, 11], [29 + d * 4.8, 7.6], [29 + d * 4.2, 4.6], [29 + d, 3.4]], s.d); b.shape([[27.4, 12.8], [27.4, 3.4], [29, 2], [30.6, 3.4], [30.6, 12.8]], s.m); b.line([28.4, 4], [28.4, 12], 0.4, s.l); }
  if (n === 2) { for (const d of [-1, 1]) b.shape([[29 + d, 12.6], [29 + d * 4.8, 10.6], [29 + d * 5.6, 8], [29 + d * 4.4, 5.2], [29 + d, 4]], '#e8b53a'); b.ball(29, 8.2, 3, 4, '#b8860f', '#ffd36b', '#fff3c4'); b.line([29, 4.6], [29, 12], 0.6, '#b8860f'); b.shape([[28, 4], [29, 0.8], [30, 4]], '#fff3c4'); heart(b, 2, 29, 8.4, 1.7); }
  if (n === 3) { for (const [a, c, d, e] of [[23.4, 5, 27, 9.6], [34.6, 5, 31, 9.6], [23, 11.4, 27, 9.8], [35, 11.4, 31, 9.8], [29, -0.6, 29, 6]] as [number, number, number, number][]) { const w = 1.3, v = Math.hypot(d - a, e - c), px = (-(e - c) / v) * w, py = ((d - a) / v) * w; b.shape([[a, c], [d + px, e + py], [d - px, e - py]], '#d5f4ff'); } b.ball(29, 8.6, 3.2, 3.4, '#3f9cc8', '#8fe0ff', '#fff'); }
  if (n === 4) { flame(b, 26.4, 5.4, 4.4); flame(b, 31.6, 5.4, 4.4); flame(b, 29, 4.8, 6.2); b.shape([[24.6, 5], [33.4, 5], [32.4, 10.6], [30.6, 13], [27.4, 13], [25.6, 10.6]], '#8f2430'); for (const a of [26.8, 29, 31.2]) b.box(a - 0.4, 6.6, 0.8, 4, '#ffb02e'); b.line([24.8, 5.6], [33.2, 5.6], 0.7, '#ff7a2a'); }
  if (n === 5) { for (const k of range(28)) { const a = (k / 28) * 2 * PI; b.oval(29 + Math.cos(a) * 5.6, 3.4 + Math.sin(a) * 1.7, 0.8, 0.7, k % 4 ? '#c99bff' : '#fff'); } mirror((X) => b.shape([[X(2.6), 9.6], [X(6.6), 7], [X(5.6), 11.4], [X(2.4), 12]], s.d), 29); skull(b, 29, 8.6, 3.6); }
  b.oval(29, 13.6, 1.9, 0.8, n ? s.l : s.d);
};
const COVER = ['#8a5a30', '#3f6fc4', '#c23a35', '#3f8fc0', '#7a1f28', '#3a2f55'];
const book = (b: Brush, n: number, t: number, clock: number): void => {
  const s = STUFF[n]!, lit = t > 0.1 && t < 1, y = 18 + Math.sin(clock * PI) * 0.4 - along(t, [0, 0], [0.3, 1.6], [1, 1.6], [1.3, 0]), page = n === 5 ? '#ece8f4' : n === 3 ? '#e6f8ff' : '#fff8e4';
  if (lit) for (const k of range(5)) b.line([31, y - 2], [31 + (k - 2) * 3.4, y - 8.6 + Math.abs(k - 2) * 1.2], 0.6, k % 2 ? s.s[0] : '#fff');
  if (n === 4) for (const a of [25.4, 31, 36.6]) flame(b, a, y - 2.4, a === 31 ? 6 : 4.6);
  for (const d of [-1, 1]) {
    const X = (v: number): number => 31 + d * v; if (n === 3) for (const [a, c] of [[6.4, 4.4], [7.6, 0], [6.6, -4.4]] as P[]) b.shape([[X(a - 1), y + c * 0.7 - 1], [X(a + 2), y + c], [X(a - 1), y + c * 0.7 + 1]], '#d5f4ff'); if (n === 5) b.shape([[X(6), y + 3], [X(9.4), y - 1.4], [X(6), y - 1]], '#ece8f4');
    b.shape([[X(0), y + 4.8], [X(7), y + 3.4], [X(7.4), y - 3.2], [X(0), y - 1.4]], COVER[n]!); b.shape([[X(0.2), y + 3.8], [X(6.2), y + 2.4], [X(6.4), y - 4], [X(3.2), y - 3.8], [X(0.2), y - 2]], page); for (const r of [0, 1, 2]) b.line([X(1.4), y - 1 + r * 1.5], [X(5.2), y - 2.2 + r * 1.5], 0.4, lit ? (n > 2 ? s.d : '#e8a020') : '#b9a98a'); if (n === 2) for (const c of [3, -3.4]) b.box(X(6.6) - 0.7, y + c - 0.7, 1.4, 1.4, '#ffd36b');
  }
  b.line([31, y - 1.4], [31, y + 5], 0.6, n ? s.g : s.d); if (n > 1) heart(b, n, 31, y + 5.2, n === 5 ? 1.5 : 1);
};
/** Where the lamp of the censer hangs, from the hand that holds it. */
const LAMP: P = [35.4, 18.6], sways = (t: number, clock: number): number => (t > 0 ? 0 : Math.sin((clock * 2 * PI) / 2.4) * 1.2);
const censer = (b: Brush, n: number, t: number, clock: number): void => {
  const s = STUFF[n]!, x = LAMP[0] + sways(t, clock), y = LAMP[1], metal = n ? s.m : '#8f9ab0', dark = n ? s.d : '#59627a', hot = ['#ffb02e', '#ffb02e', '#ff7a2a', '#ffffff', '#ffe680', '#8fffb0'][n]!; haft(b, [29, 30], [29, 8], s); rod(b, [29, 8], [LAMP[0], 7], 1.1, metal); if (n === 0) b.ball(29, 7.6, 1, 1, s.d, s.m, s.l); else heart(b, n, 29, 7, n === 5 ? 1.4 : 1.7);
  for (const k of range(6)) b.box(35.2 + ((x - LAMP[0]) * k) / 6, 8 + k * 1.15, 0.6, 0.7, k % 2 ? s.l : dark);
  if (n === 0) { b.shape([[x - 2.6, y - 1.6], [x + 2.6, y - 1.6], [x + 3, y + 1.4], [x + 1.4, y + 3.2], [x - 1.4, y + 3.2], [x - 3, y + 1.4]], '#a8603a'); b.box(x - 3, y - 2.2, 6, 1, '#c98a5a'); b.box(x - 0.5, y - 0.2, 1, 1.4, hot); }
  if (n === 1) { b.shape([[x - 2.6, y - 2.4], [x + 2.6, y - 2.4], [x + 2.6, y + 2.8], [x - 2.6, y + 2.8]], dark); b.box(x - 1.7, y - 1.5, 3.4, 3.4, '#ffe9a0'); b.box(x - 0.3, y - 1.5, 0.6, 3.4, dark); b.shape([[x - 3, y - 2.4], [x, y - 5], [x + 3, y - 2.4]], metal); }
  if (n === 2) { b.ball(x, y, 3.2, 2.9, '#b8860f', '#ffd36b', '#fff3c4'); for (const d of [-1.6, 0, 1.6]) b.box(x + d - 0.4, y - 0.2, 0.8, 1.5, hot); b.shape([[x - 1.4, y - 2.6], [x, y - 4.4], [x + 1.4, y - 2.6]], '#e8b53a'); b.box(x - 3.4, y - 0.9, 6.8, 0.5, '#8f6212'); }
  if (n === 3) { b.shape([[x, y - 4.8], [x + 2.6, y - 1], [x + 4, y + 2.6], [x, y + 3.6], [x - 4, y + 2.6], [x - 2.6, y - 1]], metal); b.poly([[x + 0.4, y - 4], [x + 2.6, y - 1], [x + 4, y + 2.6], [x + 0.4, y + 3.4]], dark); b.line([x - 1, y - 1.6], [x - 2, y + 1.6], 0.5, '#fff'); gem(b, x, y + 4.4, 0.8, '#fff'); }
  if (n === 4) { flame(b, x - 1.6, y - 1, 4); flame(b, x + 1.6, y - 1, 4); flame(b, x, y - 1, 5.6); b.shape([[x - 3.6, y - 1.4], [x + 3.6, y - 1.4], [x + 2.2, y + 2.8], [x - 2.2, y + 2.8]], '#8f2430'); for (const d of [-1.6, 0, 1.6]) b.box(x + d - 0.4, y - 0.2, 0.8, 1.6, hot); }
  if (n === 5) { mirror((X) => b.shape([[X(1.6), y - 2], [X(4.4), y - 4], [X(3.4), y]], '#ece8f4'), x); skull(b, x, y, 3); }
};
/** The smoke of a tier, inside out. */
export const FUMES = [['#fff8e4', '#e8d6b8', '#cbb79a'], ['#fff8e4', '#ffe9a0', '#d9e2f3'], ['#ffe9a0', '#fff8e4', '#ffc46b'], ['#ffffff', '#d5f4ff', '#8fe0ff'], ['#ffe680', '#ffb04a', '#ff7a2a'], ['#e6d0ff', '#c99bff', '#8a5fd0']];
/** Smoke rises from the lamp all the time, after the outline is drawn: it has none. */
const fumes = (b: Brush, n: number, t: number, clock: number): void => { const [x, y] = hung(t, sways(t, clock)), [r, v, u] = FUMES[n]![0]!.match(/\w\w/g)!.map((c) => parseInt(c, 16)); for (const i of range(4)) { const q = ((clock / 2.4) * 2 + i / 4) % 1; b.oval(x + Math.sin(q * 6 + i) * 1.3, y - 2 - q * 11, 0.7 + q * 1.3, 0.7 + q, `rgba(${r},${v},${u},${(0.75 * (1 - q)).toFixed(2)})`); } };
const hung = (t: number, sway = 0): P => { const a = t > 0 ? NEW_ARM.censer.pose(t).turn : 0, x = LAMP[0] + sway - HAND[0], y = LAMP[1] - HAND[1]; return [HAND[0] + x * Math.cos(a) - y * Math.sin(a), HAND[1] + x * Math.sin(a) + y * Math.cos(a)]; };
/** Where that lamp is on the field, for a ghost whose weapon hand is at `from` when it stands in its place. */
export const lampAt = (t: number, from: P): P => { const [x, y] = hung(t); return [from[0] - 38 + (x - 19) * 3, from[1] + 2 + (y - 27.4) * 3]; };

// ---- Bard ----
const lute = (b: Brush, n: number, t: number): void => {
  const s = STUFF[n]!, wood = ['#a9743a', '#a9642a', '#c23a35', '#55b4dd', '#c2331a', '#7a4fc0'][n]!, light = ['#dcae74', '#e0963e', '#ffd36b', '#bdeeff', '#ff7a2a', '#c99bff'][n]!; rod(b, [25, 25], [36, 14.6], 1.7, s.h); rod(b, [36, 14.6], [38.4, 14.4], 1.4, n === 1 ? '#ffd36b' : s.g);
  if (n === 0) { b.shape([[18.4, 24.4], [23, 21.6], [28.4, 26.4], [24.6, 31.4], [19.6, 30.2]], wood); b.poly([[23, 22], [27.8, 26.4], [24.6, 30.8], [23, 30.4]], light); b.line([20, 25.4], [23, 23.2], 0.4, '#fff3dc'); }
  if (n === 2) { b.shape([[17.6, 22.4], [20.6, 23.4], [23.6, 21.2], [28.6, 25], [28, 30], [23.4, 31.6], [18.4, 30.6], [19.4, 26.8]], s.m); b.ball(23.6, 26.6, 4.2, 3.6, '#8f2430', wood, '#ff8a7a'); }
  if (n === 3) { for (const [a, c] of [[17, 23], [16.6, 29.4], [22, 33], [28.4, 32]] as P[]) b.shape([[a, c], [22.4, 25], [24.6, 28]], '#d5f4ff'); } if (n === 4) { flame(b, 19, 26, 6.4); flame(b, 22.4, 24, 6); b.shape([[19, 29], [14.6, 27.4], [17, 31], [15.6, 33], [21, 31.6]], '#ffb02e'); }
  if (n === 5) b.shape([[17.4, 21.4], [21, 23.4], [18.4, 30], [16.4, 32], [15.8, 26]], '#ece8f4');
  if (n && n !== 2) b.ball(23.6, 26.4, 5.4, 4.6, wood, light, n === 1 ? '#ffd9a0' : '#fff'); b.oval(25, 25.2, 1.6, 1.4, RIM); if (n === 5) skull(b, 22, 28, 2);
  for (const d of [-0.6, 0, 0.6]) b.line([21.4 + d, 27.8 + d], [35.8 + d * 0.6, 14.8 + d * 0.6], 0.34, t > 0.1 && t < 1 ? '#fff' : '#fff3c4'); b.line([20.4, 27.4], [22.4, 29.4], 0.9, s.h); if (n > 1) heart(b, n, 38.4, 14.2, 1);
};
const drum = (b: Brush, n: number, t: number): void => {
  const s = STUFF[n]!, shell = ['#a9743a', '#c23a35', '#2f4f9a', '#55b4dd', '#5a1f28', '#3a2f55'][n]!, dark = ['#75502c', '#8f2430', '#22386f', '#2f7aa8', '#3a1218', '#241d3c'][n]!, cord = ['#f3e4c4', '#ffd36b', '#ffd36b', '#ffffff', '#ff7a2a', '#c99bff'][n]!, skin = ['#e3c3a5', '#fff3dc', '#fff8e4', '#e6f8ff', '#ffe680', '#ece8f4'][n]!;
  const beat = (d: number): number => { if (t <= 0 || t > 1.05) return 0; const q = (t / 0.17 + (d > 0 ? 0 : 1)) % 2; return q < 1 ? Math.sin(q * PI) : 0; };
  if (n === 3) for (const a of [21, 24.4, 32.6, 36]) b.shape([[a - 1.4, 26], [a, 20 + Math.abs(a - 28.5) * 0.24], [a + 1.4, 26]], '#d5f4ff'); if (n === 4) for (const a of [21.4, 35.6]) flame(b, a, 26, 6); if (n === 5) mirror((X) => b.shape([[X(6), 25.4], [X(10.4), 21.4], [X(9), 27.4], [X(6), 29]], '#ece8f4'), 28.5);
  b.shape([[21.6, 24], [22.4, 30.4], [25, 32], [32, 32], [34.6, 30.4], [35.4, 24]], shell); b.poly([[29, 25], [35, 25], [34.4, 30.2], [31.8, 31.8], [29, 31.8]], dark); for (const k of range(4)) { b.line([22.4 + k * 3.4, 25.6], [24 + k * 3.2, 31], 0.4, cord); b.line([25.6 + k * 3.2, 25.6], [24 + k * 3, 31], 0.4, cord); } if (n === 2) b.line([22, 25.4], [35, 25.4], 0.9, '#ffd36b');
  b.oval(28.5, 24, 7.6, 2.5, RIM); b.oval(28.5, 24, 7, 2, skin); b.oval(28.5, 24.2, 3.4, 0.9, n === 5 ? '#c99bff' : n === 4 ? '#ffb02e' : '#e3c3a5'); if (n > 1) heart(b, n, 28.5, 28.8, 1.6);
  for (const d of [-1, 1]) { const up = 1 - beat(d), tip: P = [28.5 + d * 2.4, 22.6 - up * 5.4], end: P = [28.5 + d * 8, 19.4 - up * 4]; rod(b, end, tip, 0.8, n ? s.k : '#d6a870'); b.ball(tip[0], tip[1], 1.1, 1.1, n > 1 ? s.d : '#cfc8e2', n > 1 ? s.m : '#fff', '#fff'); }
};
const flute = (b: Brush, n: number): void => {
  const s = STUFF[n]!, body = n === 5 ? '#ece8f4' : s.m, at = (q: number, up = 0): P => [20.4 + q * 17.6 + up * 0.15, 21.4 + q * 2.6 - up];
  if (n === 3) for (const q of [0.5, 0.66, 0.82, 0.98]) { const [a, c] = at(q); b.shape([[a - 0.8, c], [a + 0.6, c - 3.6], [a + 1, c]], '#d5f4ff'); } if (n === 4) { flame(b, 38.4, 23.4, 5); b.shape([[36, 21.6], [40, 21], [42, 23], [39.6, 24], [41.6, 25.6], [36, 26]], '#c2331a'); b.box(38, 22, 0.9, 0.9, '#ffe680'); }
  if (n === 0) { rod(b, at(0), at(1), 1.8, s.m); for (const q of [0.12, 0.44, 0.76, 0.98]) b.line(at(q, 1), at(q, -1), 0.6, s.d); b.oval(38.6, 22, 1.4, 0.9, '#6cc256'); } else { rod(b, at(0), at(1), 1.4, body); b.line(at(0, 0.4), at(0.98, 0.4), 0.34, s.l); }
  for (const k of range(6)) { const [a, c] = at(0.26 + k * 0.108); b.box(a, c - 0.2, 0.6, 0.6, RIM); } for (const q of [0.14, 0.88]) if (n) { const [a, c] = at(q); b.box(a, c - 1, 0.9, 1.9, s.g); }
  if (n === 1) b.line([37.2, 24.4], [38, 28], 0.6, '#c0408a'); if (n === 2) for (const [c, k] of [['#c23a35', 0], ['#3f6fc4', 1]] as [string, number][]) { b.line([36.6 + k, 24.4], [35.8 + k * 2.6, 29], 0.8, c); b.line([35.8 + k * 2.6, 29], [36.8 + k * 2, 31.4], 0.8, c); } if (n === 5) skull(b, 38.6, 24, 2);
};

// ---- Monk ----
const GLOVE: [string, string, string, string][] = [['#cfc4ae', '#fff8e8', '#fff', '#b9a98a'], ['#7f8cab', '#cfd8ea', '#fff', '#59627a'], ['#b8860f', '#ffd36b', '#fff3c4', '#c23a35'], ['#3f9cc8', '#8fe0ff', '#fff', '#d5f4ff'], ['#8f2430', '#ff7a2a', '#ffe680', '#4a1f22'], ['#7a4fc0', '#c99bff', '#fff', '#ece8f4']];
const glove = (b: Brush, n: number, x: number, y: number): void => {
  const [dark, mid, light, mark] = GLOVE[n]!, r = 2.6; if (n === 4) { flame(b, x - 0.4, y - 0.6, 5.2); } if (n === 3) for (const d of [-1.3, 0, 1.3]) b.shape([[x + 1.6, y + d - 0.6], [x + 5.4, y + d * 1.4 - 0.2], [x + 1.6, y + d + 0.6]], '#fff');
  b.ball(x, y, r, r * 0.92, dark, mid, light); if (n === 0) { for (const d of [-0.9, 0.3, 1.4]) b.line([x - r * 0.75, y + d], [x + r * 0.75, y + d - 0.6], 0.34, mark); b.line([x - r * 0.9, y - 1], [x - r * 0.9, y + 1], 0.8, '#c23a35'); }
  if (n === 1) for (const d of [-1.5, 0, 1.5]) b.box(x + r * 0.5, y + d - 0.5, 1.2, 1, mark); if (n === 2) { b.box(x - r, y - 1.6, 1.2, 3.2, mark); b.box(x - 0.2, y - 0.6, 1.2, 1.2, '#3f6fc4'); } if (n === 4) b.box(x - r, y - 1.4, 1.1, 2.8, mark); if (n === 5) for (const d of [-1.3, 0, 1.3]) b.line([x - 1, y + d], [x + 2.2, y + d], 0.6, mark);
};
const jab = (t: number, at: number): number => (t < at - 0.12 || t > at + 0.12 ? 0 : 1 - Math.abs(t - at) / 0.12);
const fists = (b: Brush, n: number, t: number): void => { const l = (jab(t, 0.5) + jab(t, 0.8)) * 15, r = (jab(t, 0.36) + jab(t, 0.64)) * 12, sleeve = GLOVE[n]![0]; if (l > 1) rod(b, [19, 25], [22 + l, 23.6], 1.4, sleeve); glove(b, n, 11.4 + l * 1.5, 25 - l * 0.12); glove(b, n, 28 + r, 24.4 - r * 0.1); };
const pole = (b: Brush, n: number): void => {
  const s = STUFF[n]!; rod(b, [29, 34.6], [29, 4], 1.4, ['#8fae5a', '#7a4a2a', '#a82c33', '#4f4480', '#4a1f22', '#ece8f4'][n]!); b.line([28.6, 34], [28.6, 5], 0.34, ['#d6e7a0', '#c98a5a', '#ff8a7a', '#a996d8', '#a8503a', '#fff'][n]!);
  if (n === 0) for (const c of [8, 13, 18, 31]) b.line([28, c], [30, c], 0.6, '#5f7a3a'); else for (const [a, c] of [[3, 7.4], [31.6, 36]] as P[]) { rod(b, [29, a], [29, c], 1.7, s.m); b.line([28.5, a], [28.5, c], 0.34, s.l); }
  if (n === 2) for (const c of [8.6, 30.4]) b.ball(29, c, 1.3, 0.9, '#b8860f', '#ffd36b', '#fff'); if (n === 3) for (const [c, d] of [[4, -1], [35, 1]] as P[]) { b.shape([[27.4, c], [29, c + d * 5.4], [30.6, c]], '#d5f4ff'); mirror((X) => b.shape([[X(0.6), c], [X(3.4), c + d * 2.6], [X(0.6), c - d * 2]], s.m), 29); }
  if (n === 4) { flame(b, 29, 4.6, 7); flame(b, 29, 39.4, 5); } if (n === 5) { for (const d of [-1, 1]) { b.line([29, 5], [29 + d * 4, 2.6], 0.8, '#c99bff'); b.line([29 + d * 4, 2.6], [29 + d * 3, -1.4], 0.8, '#c99bff'); b.line([29 + d * 3, -1.4], [29, -2.4], 0.8, '#c99bff'); b.ball(29 + d * 3.8, 4.8, 0.8, 0.8, '#b8860f', '#ffd36b', '#fff'); } skull(b, 29, 2, 2); }
  for (const c of [22.6, 24.6, 26.6]) b.line([28, c], [30, c + 0.4], 0.5, n > 1 ? s.g : '#5a3a24');
};
const nunchaku = (b: Brush, n: number, t: number, clock: number): void => {
  const s = STUFF[n]!, wood = ['#a9743a', '#a82c33', '#2f3f7a', '#8fe0ff', '#5a1f28', '#ece8f4'][n]!, end = ['#75502c', '#cfd8ea', '#ffd36b', '#ffffff', '#ff7a2a', '#7a4fc0'][n]!, whirls = t > 0.12 && t < 1, a = whirls ? t * 22 : 0.85 + Math.sin(clock * PI) * 0.12, top: P = [28.8, 15.6], j: P = [top[0] + Math.cos(a) * 3.4, top[1] + Math.sin(a) * 3.4], e: P = [top[0] + Math.cos(a) * 11.4, top[1] + Math.sin(a) * 11.4];
  if (whirls) for (const k of [4, 3, 2, 1]) { const q = a - k * 0.34; b.line([top[0] + Math.cos(q) * 5, top[1] + Math.sin(q) * 5], [top[0] + Math.cos(q) * 11, top[1] + Math.sin(q) * 11], 0.7, s.s[k > 2 ? 1 : 0]); } b.line(top, j, 0.7, n ? s.l : '#e3c3a5');
  for (const [p, q] of [[[28.6, 26.6], top], [j, e]] as [P, P][]) { rod(b, p, q, 1.6, wood); b.line([q[0] + (p[0] - q[0]) * 0.12, q[1] + (p[1] - q[1]) * 0.12], q, 1.8, end); if (n === 2) b.line([q[0] + (p[0] - q[0]) * 0.5, q[1] + (p[1] - q[1]) * 0.5], [q[0] + (p[0] - q[0]) * 0.56, q[1] + (p[1] - q[1]) * 0.56], 1.8, '#ffd36b'); }
  if (n === 3) { const u: P = [Math.cos(a), Math.sin(a)]; b.shape([[e[0] - u[1] * 1.4, e[1] + u[0] * 1.4], [e[0] + u[0] * 4, e[1] + u[1] * 4], [e[0] + u[1] * 1.4, e[1] - u[0] * 1.4]], '#d5f4ff'); } if (n === 4) flame(b, e[0], e[1] + 1, 4.6); if (n === 5) skull(b, e[0], e[1], 1.8);
};

// ---- Paladin ----
const GREAT: P[][] = [[[27, 20.4], [26.8, 4], [29, 1], [31.2, 4], [31, 20.4]], [[26.6, 20.4], [26.6, 1.6], [29, -2.4], [31.4, 1.6], [31.4, 20.4]], [[26, 20.4], [27, 15], [25.6, 2.4], [29, -3.4], [32.4, 2.4], [31, 15], [32, 20.4]], [[26, 20.4], [24.2, 16], [26.4, 14.4], [24.6, 7], [26.8, 5.4], [28.4, -4], [31.6, 3], [31, 6.4], [33.6, 9.6], [31.6, 13], [32.6, 17], [31.8, 20.4]],
  [[26.4, 20.4], [24.8, 15.6], [27, 12.6], [24.8, 7.6], [27.4, 4.4], [27, 0.8], [30, -4], [30.8, 0.4], [33.2, 4.4], [31.2, 8.6], [33.4, 12.8], [31.4, 16], [32, 20.4]], [[26.4, 20.4], [25.4, 12], [23.6, 7.4], [26.2, 6], [26, 0.6], [29, -4], [32, 0.6], [31.8, 6], [34.4, 7.4], [32.6, 12], [31.6, 20.4]]];
const greatsword = (b: Brush, n: number): void => {
  const s = STUFF[n]!; blade(b, GREAT[n]!, n, 29.4); b.line([27.6, 4], [27.6, 19.4], 0.4, s.l);
  if (n === 0) for (const c of [6, 11, 16]) b.line([27.4, c], [30.4, c + 1.4], 0.5, '#f3e4c4'); if (n === 1) { b.box(28.3, 3, 1.4, 16.6, '#ffd36b'); b.box(28.3, 3, 0.5, 16.6, '#fff3c4'); } if (n === 2) { b.box(28.4, 2, 1.2, 17.6, '#3f6fc4'); for (const c of [4, 8, 12, 16]) b.box(28.5, c, 1, 1, '#fff3c4'); } if (n === 3) { b.line([28.6, 0], [28.8, 19], 0.6, '#fff'); b.box(35, 6, 0.8, 0.8, '#fff'); b.box(22.6, 11, 0.8, 0.8, '#fff'); }
  if (n === 4) { b.line([28.6, 19.6], [29, 2], 1.1, '#ffb02e'); b.line([28.6, 19], [29, 6], 0.5, '#ffe680'); } if (n === 5) for (const c of [2, 5.4, 9, 12.6, 16]) { b.box(28.2, c, 1.6, 0.6, '#3a2f55'); b.box(28.7, c - 0.6, 0.6, 1.8, '#3a2f55'); }
  const wide = [4, 5.6, 7.6, 6.4, 6.6, 6.6][n]!; if (n < 2) rod(b, [29 - wide, 21.6], [29 + wide, 21.6], 1.5, n ? '#e8b53a' : s.d); else for (const d of [-1, 1]) b.shape([[29 + d, 22.8], [29 + d * 1.4, 20], [29 + d * (wide - 2.6), 20.2], [29 + d * wide, n === 4 ? 15.6 : 17.6], [29 + d * (wide - 0.8), 21.8], [29 + d * (wide - 3.6), 23]], s.g);
  grip(b, 29, 23.4, 30, n); heart(b, n, 29, 21.6, 1.7);
};
const SPEARS: P[][] = [[[29, 6], [27, 2], [29, -3], [31, 2]], [[29, 5], [26.6, 1], [27.2, -2.6], [29, -7], [30.8, -2.6], [31.4, 1]], [[29, 6], [25.4, 1.6], [27.4, -1.4], [26.4, -4], [29, -9], [31.6, -4], [30.6, -1.4], [32.6, 1.6]], [[29, 6], [26, 3], [23.4, -1.6], [27, -0.6], [27, -5], [29.4, -10], [31, -4], [34.6, -3], [32, 1.4], [32, 4]], [[29, 6], [25.6, 3], [27, 0], [25.4, -3], [28, -5], [29.6, -10], [31, -5.4], [33, -2.4], [31, 0], [32.4, 3]], [[29, 6], [26.4, 3.4], [22.6, 1.4], [26.6, -0.4], [27.4, -5], [31.4, -9.4], [31, -4], [32, 0], [35.4, 1], [32, 4]]];
const spear = (b: Brush, n: number): void => {
  const s = STUFF[n]!, cloth = ['#8d7850', '#2f5aa8', '#c23a35', '#6f5a9a', '#8f2430', '#3a2f55'][n]!; rod(b, [29, 34], [29, 4], 1.3, ['#a9743a', '#f3ead6', '#8a5a30', '#4f4480', '#4a1f22', '#ece8f4'][n]!); b.line([28.6, 33], [28.6, 5], 0.34, n === 1 || n === 5 ? '#fff' : s.k); for (const c of [8, 16, 27]) b.line([28, c], [30, c + 0.4], 0.6, n ? s.g : '#f3e4c4');
  blade(b, SPEARS[n]!, n, 29.2); b.line([28.4, 3], [28.8, -2.4], 0.4, s.l); if (n === 4) { b.line([29, 4], [29.4, -5], 0.8, '#ffb02e'); }
  if (n === 0) for (const c of [6, 7.4]) b.line([27.6, c], [30.4, c + 0.6], 0.7, '#e3c3a5'); else for (const d of [-1, 1]) b.shape([[29 + d * 0.8, 5.4], [29 + d * 4, n === 2 ? 1 : 2.2], [29 + d * 3.4, 6.2], [29 + d * 0.8, 7.4]], n === 5 ? '#ece8f4' : s.g); if (n > 1) heart(b, n, 29, 6, 1.4);
  if (n) { b.shape([[30, 9], [36, 9.6], [34.6, 11.4], [36, 13.4], [30, 13]], cloth); b.line([31, 11], [34, 11.4], 0.6, s.l); if (n === 4) flame(b, 36.4, 13, 3.4); }
};
/** The crescent blade of Guan Yu: the same line in every tier, with a back of its own. */
const crescentBlade = (n: number): P[] => [[27.6, 7.4], ...(n === 0 ? [[27.4, 2], [28.6, -3]] : n === 3 ? [[28.4, 4], [24, 3.6], [27, 1.4], [23.6, -2], [28.6, -1.8], [25, -6.4], [28.6, -6.6]] : n === 4 ? [[28.4, 4], [24.4, 5], [26, 1.6], [23, -0.4], [27.4, -1.6], [25, -5.4], [28.4, -6]] : n === 5 ? [[28, 4], [23, 5.4], [26, 0.6], [28.8, -1], [24.4, -4], [28.8, -5.6]] : [[28.4, 4], [25.6, 4.6], [22.8, 1.4], [26, 1.8], [28.8, 0.4], [29.8, -3.4]]) as P[], [29, -7.6], [26.8, -10.8], [23.4, -13], [29, -13], [33.6, -10.6], [36.8, -6.2], [38, -0.8], [36.8, 4], [33.6, 7], [30.6, 8]];
const glaive = (b: Brush, n: number): void => {
  const s = STUFF[n]!, inlay = ['#dcae74', '#97a3bd', '#2f9a6a', '#6f5a9a', '#8f2430', '#3a2f55'][n]!; haft(b, [29, 33], [29, 9], { ...s, h: ['#6b4425', '#7a4a2a', '#1f6b4c', '#4f4480', '#4a1f22', '#3a2f55'][n]!, k: ['#a57a4c', '#c98a5a', '#5fc79a', '#a996d8', '#a8503a', '#7a6aa8'][n]! }); for (const c of [17, 27, 31]) b.line([27.9, c], [30.1, c + 0.4], 0.7, n ? s.g : s.l); b.shape([[27.8, 32.6], [30.2, 32.6], [29, 36.6]], n ? s.m : '#8f9ab0');
  b.shape(crescentBlade(n), n === 2 ? '#d5dfec' : s.m); b.poly([[23.8, -12.9], [29, -13], [33.6, -10.6], [36.8, -6.2], [38, -0.8], [36.8, 4], [33.6, 7], [31, 7.8], [34.2, 3.4], [35.2, -1], [34, -5.6], [31, -9.6], [27.4, -11.8]], n === 2 ? '#ffffff' : s.l); b.poly([[28, 6.8], [28.9, 3.6], [29.4, 0.4], [30.5, -3.4], [29.6, -7.8], [27.6, -10.8], [30.2, -8.4], [31.6, -3.6], [30.6, 1.6], [30, 7.2]], n === 2 ? '#93a4be' : s.d);
  if (n === 1) b.line([31.8, 5], [32.4, -5], 0.5, inlay); if (n > 1) { for (const [p, q] of [[[31.6, 5.4], [33.2, 3]], [[33.2, 3], [31.8, 0.6]], [[31.8, 0.6], [33.6, -1.8]], [[33.6, -1.8], [32.2, -4.6]], [[32.2, -4.6], [32.6, -6.8]]] as [P, P][]) b.line(p, q, 1, inlay); b.box(31.6, -8, 1.5, 1.3, inlay); b.box(32.2, -7.7, 0.4, 0.4, n === 5 ? '#c99bff' : '#ffd36b'); } if (n === 4) for (const [a, c] of [[36.4, -8], [39.4, -2], [38.6, 4]] as P[]) b.box(a, c, 0.9, 0.9, '#ffb02e');
  if (n < 2) { b.shape([[26.6, 6.4], [31.6, 6.4], [31, 9.4], [27.2, 9.4]], n ? '#8f9ab0' : s.d); if (n === 0) return; } else if (n === 5) skull(b, 29.4, 9, 3); else { const [gold, shade] = n === 2 ? ['#e8b53a', '#b8860f'] : n === 3 ? ['#bdeeff', '#3f9cc8'] : ['#ffb02e', '#c2331a']; b.shape([[26.2, 11.6], [25.8, 8], [27.4, 6.4], [29, 8.4], [32.4, 6.6], [33.4, 8.6], [31.6, 11.6], [29, 13]], gold); b.poly([[29, 9], [32.6, 8.4], [31.4, 11.4], [29, 12.6]], shade); b.box(30, 8.6, 1.1, 1.1, '#c2331a'); b.line([26.6, 7.4], [23.8, 9.4], 0.9, '#ffd36b'); b.line([26.4, 10.4], [24, 12], 0.7, '#ffd36b'); }
  const [tuft, fluff] = n === 3 ? ['#ffffff', '#8fe0ff'] : n === 5 ? ['#7a4fc0', '#c99bff'] : ['#d8342c', '#ff8a7a']; b.shape([[30, 13], [32.6, 13.4], [35, 17], [35.4, 21], [33.4, 19.4], [32.4, 21.6], [31.2, 18]], tuft); b.line([31.4, 14.4], [33.6, 19], 0.5, fluff); b.ball(30.4, 13.2, 1, 1, tuft, fluff, '#fff');
};

// ---- marks on the field that several of them use ----
export const SONG = ['#ff8ac8', '#ffd36b', '#7fe6d8', '#fff'], GOLD = ['#fff', '#ffd36b', '#ffb02e'];
/** A note of music: one or two heads and a flag. */
export const tune = (g: Ctx, x: number, y: number, s: number, c: string, two: boolean): void => { const one = (o: number, k: string): void => { for (const [a, b2, w, h] of (two ? [[-4, 2, 4, 3], [-1, -6, 1, 9], [3, 0, 4, 3], [6, -8, 1, 9], [-1, -8, 8, 2]] : [[-3, 2, 4, 3], [0, -7, 1, 10], [1, -7, 3, 2], [3, -5, 1, 3]]) as [number, number, number, number][]) { g.fillStyle = k; g.fillRect(Math.round(x + a * s - o), Math.round(y + b2 * s - o), Math.round(w * s + o * 2), Math.round(h * s + o * 2)); } }; one(2, RIM); one(0, c); };
/** Letters nobody can read, five by five. */
const RUNES = ['1010101110110110111010101', '1000111011100010101110001', '0111010001001000000000100', '1010101110001000111010101', '0010001010100010101000100'];
export const rune = (g: Ctx, x: number, y: number, s: number, i: number, c: string): void => { const l = RUNES[i % RUNES.length]!; for (const [o, k] of [[s * 0.7, '#8a5a10'], [0, c]] as [number, string][]) for (const n of range(25)) if (l[n] === '1') { g.fillStyle = k; g.fillRect(Math.round(x + ((n % 5) - 2.5) * s - o / 2), Math.round(y + (Math.floor(n / 5) - 2.5) * s - o / 2), Math.ceil(s + o), Math.ceil(s + o)); } };
/** A fist on the field that comes from the left. */
export const fistAt = (g: Ctx, x: number, y: number, s: number, c: [string, string]): void => { ell(g, x, y, s + 2, s * 0.86 + 2, RIM); g.fillStyle = RIM; g.fillRect(Math.round(x - s * 1.9), Math.round(y - s * 0.6 - 2), Math.round(s * 1.4), Math.round(s * 1.2 + 4)); g.fillStyle = c[1]; g.fillRect(Math.round(x - s * 1.9), Math.round(y - s * 0.6), Math.round(s * 1.3), Math.round(s * 1.2)); ell(g, x, y, s, s * 0.86, c[0]); for (const i of [0, 1, 2]) { g.fillStyle = c[1]; g.fillRect(Math.round(x + s * 0.15), Math.round(y - s * 0.45 + i * s * 0.42), Math.round(s * 0.75), Math.max(1, Math.round(s * 0.1))); } ell(g, x - s * 0.3, y - s * 0.4, s * 0.3, s * 0.16, '#fff'); };
export const pow = (g: Ctx, x: number, y: number, r: number, c: string): void => { for (const i of range(8)) { const a = (i * PI) / 4 + 0.2; bar(g, [x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35], [x + Math.cos(a) * r, y + Math.sin(a) * r], (q) => 5 * (1 - q) + 1, i % 2 ? c : '#fff'); } };
export const heartAt = (g: Ctx, x: number, y: number, s: number, c: string): void => { for (const [o, k] of [[2, RIM], [0, c]] as [number, string][]) for (const [r, a, w] of [[0, 0, 2], [0, 3, 2], [1, -0.5, 6], [2, 0, 5], [3, 1, 3], [4, 2, 1]] as [number, number, number][]) { g.fillStyle = k; g.fillRect(Math.round(x + (a - 2.5) * s - o), Math.round(y + (r - 2.5) * s - o), Math.round(w * s + o * 2), Math.round(s + o * 2)); } };

// ---- how they attack ----
const sparks = (n: number): string[] => ['#fff', ...tint(n)], hop = (t: number, from: number, to: number, high: number): number => (t > from && t < to ? Math.sin(((t - from) / (to - from)) * PI) * high : 0);
export const NEW_ARM: Record<NewArm, Arm> = {
  daggers: { time: 1.3, hits: [0.44, 0.62], draw: dagger(29), left: dagger(9), hands: [HAND, [9.4, 24.6]],
    pose: (t) => ({ far: along(t, [0.1, 0], [0.38, 1], [0.8, 1], [1.2, 0]), up: 0, turn: along(t, [0, 0], [0.3, -0.8], [0.46, 1.7], [0.8, 1.3], [1.1, 0]), left: along(t, [0, 0], [0.46, -0.6], [0.52, -0.9], [0.64, 1.9], [0.85, 1.5], [1.1, 0]) }),
    fx: (g, t, _f, to, n, miss) => { cut(g, [to[0] - 22, to[1] - 4], t - 0.4, 42, -1.7, 0.9, tint(n)[0]); cut(g, [to[0] - 22, to[1] + 8], t - 0.58, 42, 1.6, -1, tint(n)[1]); for (const h of [0.44, 0.62]) burst(g, to, t - h, sparks(n), 9, 30, miss); } },
  wakizashi: { time: 1.3, hits: [0.46], draw: wakizashi, behind: sheath, pose: (t) => ({ far: along(t, [0.24, 0], [0.4, 1], [0.8, 1], [1.2, 0]), up: 0, turn: along(t, [0, 0], [0.24, -2.2], [0.4, -2.2], [0.5, 1.5], [0.85, 1.4], [1.15, 0]) }),
    fx: (g, t, _f, to, n, miss) => { cut(g, [to[0] - 26, to[1]], t - 0.41, 54, -1.9, 1.1, tint(n)[0]); burst(g, to, t - 0.46, sparks(n), 8, 34, miss); } },
  shuriken: { time: 1.4, hits: [0.58, 0.66, 0.74], draw: shuriken, pose: (t) => ({ far: 0, up: along(t, [0.1, 0], [0.34, 16], [0.6, 0]), turn: along(t, [0, 0], [0.24, -1.3], [0.36, 1], [0.8, 0]) }),
    fx: (g, t, from, to, n, miss) => range(3).forEach((i) => { const q = (t - 0.34 - i * 0.08) / 0.24, end: P = [to[0] - 6 + i * 8, to[1] - 26 + i * 26], y = from[1] - 14, at = (p: number): P => [from[0] + (end[0] - from[0]) * p, y + (end[1] - y) * p]; if (q >= 0 && q <= 1) { for (const j of [3, 2, 1]) faded(g, 0.4 - j * 0.1, () => dot(g, ...at(q - j * 0.06), 7, tint(n)[0])); nin(g, ...at(q), 10, t * 34 + i, n); } if (q > 1 && q < 3 && !miss) nin(g, end[0], end[1], 10, i, n); burst(g, end, t - 0.58 - i * 0.08, sparks(n), 8, 26, miss); }) },
  mace: { time: 1.5, hits: [0.66], draw: mace, pose: (t) => ({ far: along(t, [0.15, 0], [0.55, 1], [0.95, 1], [1.4, 0]), up: hop(t, 0.3, 0.66, 22), turn: along(t, [0, 0], [0.4, -1.4], [0.54, -1.4], [0.66, 1.4], [1, 1.3], [1.35, 0]) }),
    fx: (g, t, _f, to, n, miss) => { cut(g, [to[0] - 30, to[1]], t - 0.56, 50, -1.8, 0.9, tint(n)[0]); const q = t - 0.66; if (q > 0 && q < 0.36 && !miss) faded(g, 1 - q / 0.36, () => range(8).forEach((i) => { const a = (i * PI) / 4; bar(g, [to[0] + Math.cos(a) * 14, to[1] + Math.sin(a) * 14], [to[0] + Math.cos(a) * (24 + q * 120), to[1] + Math.sin(a) * (24 + q * 100)], () => (i % 2 ? 3 : 5), i % 2 ? '#fff' : '#ffd36b'); })); burst(g, to, q, sparks(n), 12, 40, miss); } },
  book: { time: 1.6, hits: [0.86], draw: book, hands: [[29, 24.4]], loop: 2, pose: (t) => ({ far: 0, up: along(t, [0.1, 0], [0.4, 14], [0.9, 14], [1.2, 0]), turn: 0 }),
    fx: (g, t, from, to, n, miss) => { const s: P = [from[0] - 2, from[1] - 50], q = (t - 0.42) / 0.44, c = n > 2 ? tint(n)[0] : '#ffe9a0'; if (t > 0.15 && t < 0.42) rune(g, s[0], s[1], 5 * ease((t - 0.15) / 0.2), 0, c); if (q >= 0 && q <= 1) { const p = (k: number): P => [s[0] + (to[0] - s[0]) * k * k, s[1] + (to[1] - s[1]) * k - Math.sin(k * PI) * 24]; for (const j of range(12)) faded(g, 0.7 - j / 18, () => dot(g, ...p(Math.max(0, q - j * 0.03)), 6 - j * 0.3, j % 2 ? '#fff' : c)); rune(g, ...p(q), 5, 0, '#fff3c4'); } const z = t - 0.86; if (z > 0 && z < 0.4 && !miss) faded(g, 1 - z / 0.4, () => rune(g, to[0], to[1], 5 + z * 22, 0, c)); burst(g, to, z, sparks(n), 14, 44, miss); } },
  censer: { time: 1.6, hits: [0.76, 0.98], draw: censer, after: fumes, loop: 2.4, pose: (t) => ({ far: along(t, [0.1, 0], [0.5, 0.45], [1, 0.45], [1.45, 0]), up: 0, turn: along(t, [0, 0], [0.3, -0.7], [0.55, 0.7], [0.8, -0.2], [1, 0.4], [1.3, 0]) }),
    fx: (g, t, from, to, n, miss) => {
      const way = (q: number): P => { const far = NEW_ARM.censer.pose(q).far; return [from[0] + far * Math.max(0, to[0] - 50 - from[0]), from[1] + far * (to[1] + 42 - from[1])]; };
      if (t > 0.45 && t < 1.4) faded(g, clamp((1.4 - t) * 3) * 0.85, () => range(12).forEach((i) => { const born = 0.45 + i * 0.03, q = clamp((t - born) / 0.36); if (q <= 0) return; const o = lampAt(born, way(born)); ell(g, o[0] + (to[0] + (some(i) - 0.5) * 60 - o[0]) * q, o[1] + (to[1] + (some(i + 7) - 0.4) * 60 - o[1]) * q - Math.sin(q * PI) * 14, 3 + q * 12, 3 + q * 9, FUMES[n]![i % 3]!); }));
      if (t > 0.7 && t < 1.4 && !miss) range(10).forEach((i) => { const u = ((t - 0.7) * 1.6 + some(i)) % 1; dot(g, to[0] + (some(i + 2) - 0.5) * 70, to[1] + 30 - u * 80, 4, n > 2 ? tint(n)[i % 2]! : i % 2 ? '#ff7a2a' : '#ffd36b'); }); for (const h of [0.76, 0.98]) burst(g, to, t - h, sparks(n), 8, 28, miss); } },
  lute: { time: 1.4, hits: [0.6, 0.78], draw: lute, hands: [HAND, [23, 28.4]], pose: (t) => ({ far: 0, up: along(t, [0, 0], [0.2, 10], [0.4, 0], [0.55, 8], [0.75, 0]), turn: along(t, [0, 0], [0.16, -0.2], [0.24, 0.16], [0.4, -0.16], [0.5, 0.12], [0.8, 0]) }),
    fx: (g, t, from, to, n, miss) => { const cs = [tint(n)[0], ...SONG]; for (const i of range(3)) { const q = (t - 0.18 - i * 0.11) / 0.42; if (q > 0 && q < 1) faded(g, 1.3 - q, () => { const x = from[0] + 10 + (to[0] - from[0]) * q; for (let a = -1; a <= 1; a += 0.1) dot(g, x + Math.cos(a) * (14 + q * 12), from[1] - 8 + (to[1] - from[1] + 8) * q + Math.sin(a) * (14 + q * 32), 5, cs[i]!); }); } for (const i of range(3)) { const q = (t - 0.2 - i * 0.12) / 0.44; if (q > 0 && q < 1) tune(g, from[0] + 6 + (to[0] - from[0]) * q, from[1] - 18 + (to[1] - from[1] + 18) * q - Math.sin(q * PI) * (30 - i * 14), 1.6, SONG[i]!, i === 1); } for (const h of [0.6, 0.78]) burst(g, to, t - h, [...sparks(n), ...SONG], 9, 32, miss); } },
  drum: { time: 1.5, hits: [0.52, 0.86], draw: drum, hands: [], pose: (t) => ({ far: 0, up: t > 0 && t < 1.05 ? Math.abs(Math.sin((t / 0.17) * PI)) * 5 : 0, turn: 0 }),
    fx: (g, t, from, to, n, miss) => { [0.17, 0.51].forEach((s, i) => { const q = (t - s) / 0.35; if (q > 0 && q < (miss ? 0.95 : 1.4)) faded(g, 1.4 - q, () => { const x = from[0] + (to[0] - from[0]) * q, y = from[1] + 4 + (to[1] + 42 - from[1] - 4) * q; for (let a = -1; a <= 1; a += 0.08) dot(g, x + Math.cos(a) * 16, y + Math.sin(a) * 26, 6, tint(n)[i]!); range(5).forEach((j) => dot(g, x - j * 9, y + 20 - Math.abs(Math.sin(q * 9 + j)) * 12, 5, j % 2 ? '#a9825c' : '#6a4f38')); }); }); for (const h of [0.52, 0.86]) burst(g, [to[0], to[1] + 24], t - h, sparks(n), 11, 38, miss); } },
  flute: { time: 1.5, hits: [0.78, 0.92, 1.06], draw: flute, hands: [[26, 24.4], [31.6, 25.2]], pose: (t) => ({ far: 0, up: along(t, [0, 0], [0.3, 9], [0.9, 9], [1.2, 0]), turn: along(t, [0, 0], [0.3, -0.14], [0.6, 0.08], [0.9, -0.1], [1.2, 0]) }),
    fx: (g, t, from, to, n, miss) => range(3).forEach((i) => { const q = (t - 0.24 - i * 0.14) / 0.54, c = i ? tint(n)[i - 1]! : SONG[0]!, end: P = [to[0] - 6 + i * 8, to[1] - 18 + i * 18], at = (p: number): P => [from[0] + 22 + (end[0] - from[0] - 22) * p, from[1] - 6 + (end[1] - from[1] + 6) * p + Math.sin(p * 9 + i) * 22 * (1 - p * 0.6)]; if (q > 0 && q < 1) { for (const j of range(7)) faded(g, 0.6 - j * 0.08, () => dot(g, ...at(Math.max(0, q - j * 0.03)), 4, c)); tune(g, ...at(q), 1.7, c, i === 1); } burst(g, end, t - 0.78 - i * 0.14, [c, '#fff'], 9, 28, miss); }) },
  fists: { time: 1.4, hits: [0.36, 0.5, 0.64, 0.8], draw: fists, hands: [], pose: (t) => ({ far: along(t, [0.06, 0], [0.3, 1], [0.92, 1], [1.3, 0]), up: 0, turn: 0 }),
    fx: (g, t, _f, to, n, miss) => { if (!miss) NEW_ARM.fists.hits.forEach((h, i) => { const q = t - h + 0.02; if (q > 0 && q < 0.16) faded(g, 1.4 - q * 8, () => pow(g, to[0] - 8 + (i % 2) * 12, to[1] + 26 - (i % 2) * 26 - i * 5, 12 + q * 110, tint(n)[0])); }); } },
  pole: { time: 1.5, hits: [0.56, 0.84], wide: true, draw: pole, pose: (t) => ({ far: along(t, [0.1, 0], [0.5, 1], [1, 1], [1.4, 0]), up: 0, turn: along(t, [0, 0], [0.1, 0], [0.56, 7.6], [0.64, 7.6], [0.84, 10.4], [1.05, 10.4], [1.45, 4 * PI]) }),
    fx: (g, t, _f, to, n, miss) => { cut(g, [to[0] - 28, to[1]], t - 0.5, 52, -1.8, 1, tint(n)[0]); cut(g, [to[0] - 28, to[1] + 4], t - 0.78, 52, 1.8, -1, tint(n)[1]); for (const h of [0.56, 0.84]) burst(g, to, t - h, sparks(n), 10, 38, miss); } },
  nunchaku: { time: 1.4, hits: [0.44, 0.6, 0.76], draw: nunchaku, loop: 2, pose: (t) => ({ far: along(t, [0.1, 0], [0.4, 1], [0.9, 1], [1.3, 0]), up: 0, turn: along(t, [0, 0], [0.36, -0.5], [0.46, 0.9], [0.52, -0.3], [0.62, 0.9], [0.68, -0.3], [0.78, 1], [1.1, 0]) }),
    fx: (g, t, _f, to, n, miss) => NEW_ARM.nunchaku.hits.forEach((h, i) => { cut(g, [to[0] - 26, to[1] - 8 + i * 10], t - h + 0.05, 40, i % 2 ? 1.4 : -1.6, i % 2 ? -1 : 0.9, tint(n)[i % 2]!); burst(g, [to[0], to[1] - 10 + i * 12], t - h, sparks(n), 8, 28, miss); }) },
  great: { time: 1.7, hits: [0.82], wide: true, draw: greatsword, pose: (t) => ({ far: along(t, [0.15, 0], [0.7, 1], [1.15, 1], [1.6, 0]), up: hop(t, 0.5, 0.82, 20), turn: along(t, [0, 0], [0.45, -2], [0.7, -2], [0.84, 1.45], [1.2, 1.4], [1.55, 0]) }),
    fx: (g, t, _f, to, n, miss) => { cut(g, [to[0] - 40, to[1] + 8], t - 0.72, 78, -2, 0.7, tint(n)[0]); cut(g, [to[0] - 40, to[1] + 8], t - 0.75, 62, -2, 0.7, tint(n)[1]); burst(g, to, t - 0.82, sparks(n), 16, 56, miss); if (t > 0.82 && t < 1.2) range(12).forEach((k) => dot(g, to[0] - 40 + k * 8, to[1] + 62 - (k % 3) * 16 * Math.sin(((t - 0.82) / 0.38) * PI), 5, k % 2 ? '#a9825c' : tint(n)[0])); } },
  spear: { time: 1.4, hits: [0.44, 0.74], wide: true, draw: spear, pose: (t) => (t > 5 ? { far: 0, up: 0, turn: PI } : { far: along(t, [0.1, 0], [0.32, 0.62], [0.44, 0.9], [0.58, 0.62], [0.74, 0.95], [0.9, 0.7], [1.3, 0]), up: along(t, [0.5, 0], [0.62, 14], [0.9, 14], [1.1, 0]), turn: along(t, [0, 0], [0.26, 1.5], [1, 1.5], [1.3, 0]) }),
    fx: (g, t, _f, to, n, miss) => NEW_ARM.spear.hits.forEach((h, i) => { const q = t - h + 0.04, y = to[1] + 39 - i * 14; if (q > 0 && q < 0.2) faded(g, 1.4 - q * 7, () => { for (const d of [-1, 0, 1]) bar(g, [to[0] - 96 + Math.abs(d) * 18, y + d * 9], [to[0] - 6 + q * 90, y + d * 3], (p) => (d ? 3 : 6) * p + 1, d ? tint(n)[0] : '#fff'); }); burst(g, [to[0], y], t - h, sparks(n), 11, 36, miss); }) },
  glaive: { time: 1.6, hits: [0.58, 0.9], wide: true, draw: glaive, pose: (t) => ({ far: along(t, [0.1, 0], [0.5, 0.8], [1.02, 0.8], [1.45, 0]), up: 0, turn: along(t, [0, 0], [0.4, -1.8], [0.62, 1.9], [0.74, 2.05], [0.96, -0.6], [1.12, -0.6], [1.42, 0]) }),
    fx: (g, t, _f, to, n, miss) => { const [a, c] = n === 2 ? ['#8ff0be', '#35b57c'] : tint(n), at: P = [to[0] - 48, to[1] + 4]; cut(g, at, t - 0.49, 92, -2, 1.1, c); cut(g, at, t - 0.52, 76, -2, 1.1, a); cut(g, at, t - 0.81, 92, 1.3, -1.7, c); for (const h of [0.58, 0.9]) burst(g, to, t - h, ['#fff', a, c], 14, 48, miss); } },
};
