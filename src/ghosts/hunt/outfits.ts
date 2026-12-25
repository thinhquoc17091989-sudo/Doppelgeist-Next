/** The hats and the armor of the three classes, and a ghost of a class put together with its weapon. */
import { colourOf } from '../sprite';
import { ARM } from './arms';
import { ARMOR, body, cover, HATS, type Face, type Worn } from './art';
import { brush, INKLINE, outline, type Brush, type P } from './brush';
import type { ArmKey, ClassKey } from './classes';
import type { Slot } from './rules';

type Draw = (b: Brush) => void;
const old = (l: ({ draw: Draw } | null)[], n: number): Draw => (b) => l[n]!.draw(b), spark = (b: Brush, a: number, c: number, col = '#fff3a0'): void => { b.line([a - 0.8, c], [a + 0.8, c], 0.34, col); b.line([a, c - 0.8], [a, c + 0.8], 0.34, col); };
const both = (f: (x: (n: number) => number, d: number) => void): void => { for (const d of [-1, 1]) f((n) => 19 + d * n, d); };

// ---- hats ----
const kettle: Draw = (b) => { b.shape([[13.4, 15.4], [13.8, 12.6], [16, 10.6], [19, 9.8], [22, 10.6], [24.2, 12.6], [24.6, 15.4]], '#8f9ab0'); b.poly([[21.4, 10.4], [22, 10.6], [24.2, 12.6], [24.6, 15.4], [22, 15.4]], '#6f7f99'); b.line([15, 13], [17, 11], 0.7, '#dfe6f5'); b.shape([[9.6, 16.8], [13, 14.8], [25, 14.8], [28.4, 16.8], [25, 17], [13, 17]], '#aebad0'); b.line([11.4, 16.2], [26, 16.2], 0.34, '#6f7f99'); for (const a of [14, 19, 24]) b.box(a - 0.3, 15.2, 0.6, 0.6, '#59627a'); };
const lion: Draw = (b) => {
  b.shape([[17.4, 9.6], [14.6, 5.4], [10, 4], [6.6, 6.6], [6, 11], [8.6, 9], [9.4, 12], [12, 9.6], [14, 11.6]], '#c23a35'); b.line([8, 7.4], [14, 7], 0.5, '#ff8a7a'); b.line([9.6, 9.6], [14.6, 9], 0.34, '#7d1f28');
  b.shape([[12, 18.6], [12.2, 13], [15, 10], [19, 9], [23, 10], [25.8, 13], [26, 18.6], [23.4, 17], [19, 16.4], [14.6, 17]], '#f2bb35'); b.poly([[22, 9.8], [23, 10], [25.8, 13], [26, 18.6], [23.4, 17]], '#b8860f'); b.line([13.6, 13.4], [16, 11], 0.8, '#fff3c4');
  b.shape([[12.6, 15.4], [25.4, 15.4], [25.6, 16.8], [12.4, 16.8]], '#8f6212'); b.ball(19, 13.4, 1.9, 1.9, '#8f6212', '#ffd36b', '#fff3c4'); both((X) => b.box(X(0.7) - 0.2, 13, 0.5, 0.5, INKLINE)); b.box(18.6, 14.2, 0.8, 0.4, INKLINE);
};
const hooded = (main: string, dark: string, light: string, trim: string): Draw => (b) => { b.shape([[11.6, 19.4], [11.4, 15.6], [13.4, 12.2], [17, 10.2], [20, 9.8], [24, 11], [26.4, 14.6], [26.6, 19.4], [24.6, 17.2], [22, 15.6], [19, 15], [16, 15.6], [13.4, 17.2]], main); b.poly([[22, 10.4], [24, 11], [26.4, 14.6], [26.6, 19.4], [24.6, 17.2], [23, 16]], dark); b.line([13.6, 13.4], [17, 11], 0.7, light); b.line([13.4, 17], [16, 15.4], 0.5, trim); b.line([16, 15.4], [22, 15.4], 0.5, trim); b.line([22, 15.4], [24.6, 17], 0.5, trim); };
const green: Draw = (b) => { hooded('#3f8a4c', '#2c6638', '#74c47c', '#d6e7a0')(b); };
const hawk: Draw = (b) => { b.shape([[22, 12.6], [27, 8], [32.6, 3.6], [31, 8.6], [25, 14]], '#f3e4c4'); b.line([23, 13], [31.4, 5], 0.34, '#8a5a30'); for (const [a, c] of [[26.4, 11], [28.4, 9], [30, 7.4]] as P[]) b.line([a, c], [a + 1.2, c + 0.4], 0.5, '#8a5a30'); b.shape([[12.4, 15.6], [14, 11.4], [18, 8.6], [24, 9.4], [26, 15]], '#7a5a34'); b.poly([[22, 9.2], [24, 9.4], [26, 15], [23, 15.2]], '#5a3f22'); b.line([14.6, 12.6], [18, 9.8], 0.7, '#b98f55'); b.shape([[8, 13.4], [12.6, 14.6], [26, 14.6], [32, 17.4], [25, 17.2], [12, 17]], '#8f6a3e'); b.line([12.6, 14.4], [26, 14.4], 0.9, '#c23a35'); };
const antler: Draw = (b) => { both((X) => { for (const [w, c] of [[1.7, INKLINE], [0.9, '#e3c3a5']] as [number, string][]) for (const [p, q] of [[[5, 12], [8, 7.6]], [[8, 7.6], [7.4, 2.8]], [[8, 7.6], [12, 5]], [[7.8, 5.4], [10, 2.4]], [[6.6, 9.8], [10.4, 9.6]]] as [P, P][]) b.line([X(p[0]), p[1]], [X(q[0]), q[1]], w, c); }); hooded('#cfe6f5', '#9cc0da', '#ffffff', '#ffffff')(b); for (let k = 0; k < 9; k++) b.oval(12.8 + k * 1.55, 16.8 - Math.sin((k / 8) * Math.PI) * 1.6, 1.1, 0.9, k % 2 ? '#ffffff' : '#e3f1fa'); };
const leaves: Draw = (b) => { for (let k = 0; k < 9; k++) { const q = k / 8, a = 11.6 + q * 14.8, c = 15.6 - Math.sin(q * Math.PI) * 3.4, up = k % 2 ? 5.4 : 3.4, lean = (q - 0.5) * 4; b.shape([[a - 1.4, c], [a - 1 + lean * 0.5, c - up * 0.6], [a + lean, c - up], [a + 1.4 + lean * 0.3, c - up * 0.5], [a + 1.2, c]], k % 2 ? '#7fe0b0' : '#4fb98a'); b.line([a, c], [a + lean * 0.8, c - up * 0.8], 0.34, '#d5ffe9'); } b.ball(19, 13, 1.6, 1.6, '#8a84b8', '#f6ecc4', '#fff'); for (const [a, c] of [[9.4, 9], [28.8, 8], [19, 4.6]] as P[]) spark(b, a, c, '#d5ffe9'); };
const novice: Draw = (b) => { b.shape([[12.6, 16], [13.8, 11.8], [17, 8.6], [21, 7.6], [26, 9], [29.6, 13.4], [26.8, 13], [25.4, 16]], '#8a84b8'); b.poly([[22, 8], [26, 9], [29.6, 13.4], [26.8, 13], [25.4, 16], [22.6, 16]], '#6a6496'); b.line([14.8, 12], [17.6, 9.8], 0.7, '#c9c4ea'); b.shape([[12, 14.6], [26, 14.6], [26.2, 17], [11.8, 17]], '#e3e0f2'); b.oval(29.8, 14.2, 1.5, 1.5, INKLINE); b.oval(29.8, 14.2, 1.1, 1.1, '#fff'); };
const witch: Draw = (b) => { b.shape([[13, 15.6], [15, 10.6], [14.6, 6.4], [17.6, 3.6], [22, 1.6], [26, 3.4], [29.6, 1.8], [28, 6], [24, 6.6], [22.6, 9.6], [25, 15.6]], '#2f3a4a'); b.poly([[22, 1.8], [26, 3.4], [29.6, 1.8], [28, 6], [24, 6.6], [22.6, 9.6], [25, 15.6], [21.6, 15.6], [20.4, 9]], '#1f2734'); b.line([15.6, 8], [18, 5], 0.6, '#5f7088'); b.line([15.6, 10.6], [18, 11.4], 0.5, '#1f2734'); b.shape([[7, 17], [12, 14.8], [26, 14.8], [31.4, 16.6], [25, 17.6], [13, 17.6]], '#3a475a'); b.poly([[14, 13], [24, 13], [24.8, 15], [13.2, 15]], '#8fc43f'); b.shape([[17.4, 12.6], [20.6, 12.6], [20.6, 15.4], [17.4, 15.4]], '#ffd36b'); b.box(18.3, 13.5, 1.4, 1, '#2f3a4a'); };
const rime: Draw = (b) => { for (const [a, h] of [[13, 4], [16, 6.4], [19, 9], [22, 6.4], [25, 4]] as P[]) { b.shape([[a - 1.3, 14.6], [a - 0.9, 14 - h * 0.6], [a, 13.6 - h], [a + 1.3, 14 - h * 0.5], [a + 1.3, 14.6]], '#8fe0ff'); b.line([a - 0.4, 13.6], [a - 0.2, 14 - h * 0.7], 0.34, '#fff'); } b.shape([[12, 14], [19, 15.4], [26, 14], [26, 16], [19, 17.4], [12, 16]], '#d5f4ff'); b.ball(19, 15.6, 1.3, 1.3, '#2f7aa8', '#55b4dd', '#fff'); for (const [a, c] of [[9, 9], [29.4, 10]] as P[]) spark(b, a, c, '#fff'); };
const third: Draw = (b) => { for (let k = 0; k < 40; k++) { const a = (k / 40) * 2 * Math.PI, n = ((k + 1) / 40) * 2 * Math.PI, p = (q: number): P => [19 + Math.cos(q) * 8.6, 8 + Math.sin(q) * 2.6]; b.line(p(a), p(n), 1.9, INKLINE); } for (let k = 0; k < 40; k++) { const a = (k / 40) * 2 * Math.PI, n = ((k + 1) / 40) * 2 * Math.PI, p = (q: number): P => [19 + Math.cos(q) * 8.6, 8 + Math.sin(q) * 2.6]; b.line(p(a), p(n), 1.1, k % 5 ? '#8a5fd0' : '#e6d0ff'); } b.shape([[13.6, 7.4], [16, 4.8], [19, 3.8], [22, 4.8], [24.4, 7.4], [22, 10], [19, 11], [16, 10]], '#fff'); b.ball(19, 7.4, 2.4, 2.6, '#7a4fc0', '#c99bff', '#fff'); b.oval(19, 7.5, 0.7, 1.6, INKLINE); for (const [a, c] of [[9.4, 3.6], [28.8, 3], [19, 0.6]] as P[]) spark(b, a, c, '#e6d0ff'); };

// ---- armor ----
const sunplate: Draw = (b) => { b.layer('destination-over', () => b.poly([[13, 20.4], [25, 20.4], [28.6, 25], [30.4, 31], [25, 29.4], [19, 31], [13, 29.4], [7.6, 31], [9.4, 25]], '#a82c33')); cover(b, '#ffd36b', '#d99a26', () => { b.line([13, 24.4], [17, 25.4], 0.6, '#fff'); b.box(10, 26.8, 18, 0.4, '#8f6212'); for (let k = 0; k < 7; k++) { const a = Math.PI + (k * Math.PI) / 6; b.line([19, 27], [19 + Math.cos(a) * 4, 27 + Math.sin(a) * 3.4], 0.5, '#ff7a2a'); } b.oval(19, 27, 1.7, 1.5, '#e0473f'); }); both((X) => { b.shape([[X(5.4), 23.6], [X(6), 20.4], [X(9), 18.8], [X(11.4), 20.6], [X(10.4), 24]], '#ffd36b'); b.line([X(7), 21.6], [X(9.6), 20.6], 0.6, '#fff3c4'); b.ball(X(8), 22.4, 0.9, 0.9, '#8f1f28', '#e0473f', '#ffb0a8'); }); };
/** What hangs on a ranger's back: a quiver, and a cloak that every tier has in its own way. */
const cloak = (b: Brush, main: string, dark: string, feather: string, hem?: string): void => b.layer('destination-over', () => {
  for (const [a, c] of [[8.2, 9.6], [6.4, 11], [10, 8.6]] as P[]) { b.line([a, c], [a + 3.4, c + 8], 0.5, '#e3c3a5'); b.poly([[a - 1, c - 0.6], [a + 0.6, c - 1.4], [a + 1.4, c + 1.4], [a, c + 1.8]], feather); } b.shape([[6.6, 14.6], [11, 12.8], [15, 23], [11, 25]], '#8a5a30');
  if (hem) for (let k = 0; k < 8; k++) b.oval(8.6 + k * 3, 30, 1.7, 1.3, hem);
  both((X) => { b.line([X(6.4), 23], [X(9), 29.6], 0.5, dark); }); b.poly([[13, 20.4], [25, 20.4], [28.6, 25], [30, 30.4], [25, 29], [19, 30.6], [13, 29], [8, 30.4], [9.4, 25]], main);
});
const strap = (b: Brush, c: string, buckle: string): void => { b.line([12.4, 22.6], [22.4, 28], 0.8, c); b.box(10, 25.8, 18, 1, c); b.box(17.8, 25.4, 2.4, 1.8, buckle); };
const patch: Draw = (b) => { b.layer('destination-over', () => b.shape([[6.6, 14.6], [11, 12.8], [15, 23], [11, 25]], '#a9743a')); cover(b, '#b09a72', '#8d7850', () => { b.box(12, 24, 3, 2.6, '#7a9a5a'); b.box(21.4, 25, 3, 2.4, '#b0603f'); for (const [a, c] of [[12, 24], [14.4, 24], [21.4, 25], [24, 27]] as P[]) b.box(a, c, 0.5, 0.5, '#fff3dc'); b.line([19, 25], [19, 28], 0.4, '#5a4a2a'); }); };
const tunic: Draw = (b) => { cloak(b, '#2c6638', '#1d4726', '#ffd36b'); cover(b, '#5f9a4e', '#437a3a', () => { strap(b, '#6b4425', '#ffd36b'); b.grain(12, 23, 14, 5, 18, '#a5cf7c'); }); };
const wings: Draw = (b) => { b.layer('destination-over', () => both((X) => { for (const [k, c] of [[0, '#f3e4c4'], [1, '#b98f55'], [2, '#7a5a34']] as [number, string][]) b.shape([[X(6), 20.6 + k], [X(12.4 - k), 21 + k * 2.4], [X(11.6 - k), 24.4 + k * 2.2], [X(6), 25 + k]], c); })); cloak(b, '#7a5a34', '#4f3820', '#f3e4c4'); cover(b, '#a87c48', '#7f5b31', () => { strap(b, '#4f3820', '#ffd36b'); for (let k = 0; k < 8; k++) b.line([12 + k * 1.9, 24.8], [12.6 + k * 1.9, 25.6], 0.5, '#f3e4c4'); }); };
const fur: Draw = (b) => { cloak(b, '#5f8fb8', '#3f6a90', '#bdf3ff', '#fff'); cover(b, '#8fc4e6', '#6a9fc4', () => { strap(b, '#3f6a90', '#fff'); b.grain(12, 25, 14, 4, 14, '#fff'); }); for (let k = 0; k < 8; k++) { const q = k / 7; b.oval(11.6 + q * 14.8, 22.8 + Math.sin(q * Math.PI) * 1.8, 1.8, 1.3, k % 2 ? '#ffffff' : '#dceefa'); } };
const stars: Draw = (b) => { cloak(b, '#1f3f4a', '#7fe0b0', '#7fe0b0'); cover(b, '#1c5a55', '#123f3e', () => { b.line([12.4, 22.6], [22.4, 28], 0.6, '#7fe0b0'); for (const [a, c] of [[13.4, 25.6], [16, 27], [21.6, 25], [24.4, 26.4], [19, 26.6]] as P[]) b.box(a, c, 0.6, 0.6, '#fff3a0'); }); both((X) => b.shape([[X(5.6), 23.4], [X(8.6), 19.6], [X(11.6), 20.4], [X(9.6), 23.8]], '#4fb98a')); b.ball(19, 24.6, 1.2, 1.2, '#8a84b8', '#f6ecc4', '#fff'); };
const robe = (main: string, dark: string, light: string, trim: string, jewel: [string, string, string], more?: (b: Brush) => void): Draw => (b) => { b.layer('destination-over', () => b.poly([[12.6, 21], [25.4, 21], [28.6, 26], [30.6, 31.4], [25, 30], [19, 31.6], [13, 30], [7.4, 31.4], [9.4, 26]], dark)); cover(b, main, dark, () => { b.box(18.2, 24.6, 1.6, 4, trim); more?.(b); }); both((X) => b.shape([[X(1.2), 24.4], [X(7), 21], [X(8.6), 23.4], [X(5), 25]], light)); b.ball(19, 24.6, 1.1, 1.1, ...jewel); };
const plain: Draw = (b) => { b.layer('destination-over', () => b.poly([[13, 21], [25, 21], [27.6, 26], [28.6, 30], [19, 30.6], [9.4, 30], [10.4, 26]], '#6a6496')); cover(b, '#8a84b8', '#6a6496', () => { b.box(10, 25.8, 18, 0.8, '#e3c3a5'); b.line([20, 26.4], [21, 28.6], 0.6, '#e3c3a5'); b.grain(12, 23, 14, 5, 14, '#b4aedb'); }); };
const astral = robe('#5b47c8', '#43329f', '#7a68e6', '#ffd36b', ['#2a6f99', '#55b4dd', '#d5f4ff'], (b) => { for (const [a, c] of [[13.4, 25.6], [16, 27], [22, 26.6], [24.6, 24.8]] as P[]) b.box(a, c, 0.6, 0.6, '#fff3a0'); });
const runes = robe('#1f7f7a', '#125450', '#35a39a', '#0e3f3d', ['#0e3f3d', '#8fffe6', '#fff'], (b) => { for (const a of [12.6, 15.4, 21.8, 24.4]) { b.line([a, 24.8], [a, 27.4], 0.5, '#8fffe6'); b.line([a, 25.2], [a + 1, 26], 0.4, '#8fffe6'); b.line([a + 1, 26], [a, 26.6], 0.4, '#8fffe6'); } });
const ember: Draw = (b) => { robe('#a8323a', '#6e1a26', '#d9534a', '#ffb02e', ['#8f2430', '#ffb02e', '#fff3a0'], (x) => { for (const a of [11.6, 14, 16.4, 21.4, 23.8, 26]) x.poly([[a - 1, 29], [a, 24.8 + (a % 2)], [a + 1.1, 29]], '#ff7a2a'); })(b); both((X) => b.shape([[X(6), 21.6], [X(7.6), 18], [X(8.4), 19.8], [X(10.6), 18.4], [X(9), 23]], '#ff7a2a')); };

const GEAR: Record<ClassKey, { h: Draw[]; a: Draw[] }> = {
  fighter: { h: [kettle, old(HATS, 2), lion, old(HATS, 4), old(HATS, 5)], a: [old(ARMOR, 1), old(ARMOR, 2), old(ARMOR, 3), old(ARMOR, 4), sunplate] },
  ranger: { h: [old(HATS, 1), green, hawk, antler, leaves], a: [patch, tunic, wings, fur, stars] },
  mage: { h: [novice, old(HATS, 3), witch, rime, third], a: [plain, astral, runes, ember, old(ARMOR, 5)] } };
/** Hats that float leave the face clear by themselves. */
const floats = (cls: ClassKey, tier: number): boolean => tier === 5 && cls !== 'ranger';

// ---- put together ----
const S = 3, OX = 12, OY = 14, GW = 68, GH = 50, HAND: P = [28.6, 24.6];
/** Where the middle and the feet of a ghost are on its picture, in pixels. */
export const MID = (19 + OX) * S, FEET = (27.4 + OY) * S;
const turned = (r: number) => ([a, c]: P): P => { const x = a - HAND[0], y = c - HAND[1]; return [HAND[0] + x * Math.cos(r) - y * Math.sin(r), HAND[1] + x * Math.sin(r) + y * Math.cos(r)]; };
const paper = (): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = GW * S; c.height = GH * S; return [c, c.getContext('2d', { willReadFrequently: true })!]; };
const made = new Map<string, HTMLCanvasElement>();
/** A ghost of a class, `t` seconds into its attack; below 0 it only holds its weapon. `clock` moves what never rests. */
export function classHero(look: string, cls: ClassKey, arm: ArmKey, gear: Worn, face: Face, t: number, clock: number): HTMLCanvasElement {
  const lively = arm === 'sphere' && gear.w > 0, beat = lively ? Math.floor(clock * 12) / 12 : 0, at = Math.round(Math.max(0, t) * 24) / 24, key = `${look} ${cls} ${arm} ${gear.w}${gear.h}${gear.a} ${face} ${at} ${lively ? beat % 6.25 : ''}`, had = made.get(key); if (had) return had;
  const [c, x] = paper(), put = (f: (p: P) => P = (p) => p): Brush => brush(x, S, (p) => { const [a, d] = f(p); return [a + OX, d + OY]; }), b = put(), w = ARM[arm];
  body(b, look, face); if (gear.a) GEAR[cls].a[gear.a - 1]!(b); if (gear.h) GEAR[cls].h[gear.h - 1]!(floats(cls, gear.h) ? b : put(([a, d]) => [a, d - 0.7]));
  if (gear.w) { w.behind?.(b, gear.w - 1); w.draw(put(turned(w.pose(at).turn)), gear.w - 1, at, beat); }
  if (arm !== 'sphere' && gear.w) { const col = colourOf(look); b.ball(HAND[0], HAND[1], 1.8, 1.7, col.a, col.t, '#fff'); }
  outline(x, c.width, c.height); if (made.size > 700) made.clear(); made.set(key, c); return c;
}
const signs = new Map<string, string>();
/** One piece alone, cut to its size, as an image address. Armor is cut from a ghost that wears it. */
export function classPiece(cls: ClassKey, arm: ArmKey, slot: Slot, n: number): string {
  const key = `${slot === 'w' ? arm : cls}${slot}${n}`, had = signs.get(key); if (had) return had;
  const [c, x] = paper(), b = brush(x, S, ([a, d]) => [a + OX, d + OY]);
  if (slot === 'w') { ARM[arm].behind?.(b, n - 1); ARM[arm].draw(b, n - 1, 0, 0); } else { if (slot === 'a') body(b, 'tinker-b', 'plain'); GEAR[cls][slot][n - 1]!(b); }
  outline(x, c.width, c.height); if (slot === 'a') x.clearRect(0, 0, c.width, (19.4 + OY) * S);
  const d = x.getImageData(0, 0, c.width, c.height).data; let l = c.width, t = c.height, r = 0, u = 0;
  for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) if (d[(j * c.width + i) * 4 + 3]! > 40) { l = Math.min(l, i); r = Math.max(r, i); t = Math.min(t, j); u = Math.max(u, j); }
  const o = document.createElement('canvas'); o.width = Math.max(1, r - l + 1); o.height = Math.max(1, u - t + 1); o.getContext('2d')!.drawImage(c, -l, -t); const url = o.toDataURL(); signs.set(key, url); return url;
}
