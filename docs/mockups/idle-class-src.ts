/** The art of the class mockup: three outfits, nine weapons, and how each one attacks. Built into idle-class-art.js. */
import { ARMOR, body, cover, HATS, type Face } from '../../src/ghosts/hunt/art';
import { brush, ell, INKLINE, outline, type Brush, type Ctx, type P } from '../../src/ghosts/hunt/brush';
import { colourOf } from '../../src/ghosts/sprite';
export { monster } from '../../src/ghosts/hunt/foes';
export { foeAt } from '../../src/ghosts/hunt/rules';
export { drawWave, reaches, SLAM, slam, SLAMMED, thrown } from '../../src/ghosts/hunt/slam';
export { ell, INKLINE };

const S = 3, OX = 12, OY = 14, GW = 68, GH = 50;
/** Where the feet and the middle of a ghost are on its picture, in pixels. */
export const FOOT = (27.4 + OY) * S, MID = (19 + OX) * S;
export type ClassKey = 'fighter' | 'ranger' | 'mage';
const clamp = (n: number): number => Math.max(0, Math.min(1, n)), ease = (n: number): number => { const p = clamp(n); return p * p * (3 - 2 * p); };
/** Runs through points in time: [seconds, value]. */
const along = (t: number, ...k: [number, number][]): number => { if (t <= k[0]![0]) return k[0]![1]; for (let i = 1; i < k.length; i++) if (t <= k[i]![0]) return k[i - 1]![1] + (k[i]![1] - k[i - 1]![1]) * ease((t - k[i - 1]![0]) / (k[i]![0] - k[i - 1]![0])); return k.at(-1)![1]; };

// ---- outfits ----
const hood = (b: Brush): void => {
  b.shape([[11.6, 19.4], [11.4, 15.6], [13.4, 12.2], [17, 10.2], [20, 9.8], [24, 11], [26.4, 14.6], [26.6, 19.4], [24.6, 17.2], [22, 15.6], [19, 15], [16, 15.6], [13.4, 17.2]], '#3f8a4c');
  b.poly([[22, 10.4], [24, 11], [26.4, 14.6], [26.6, 19.4], [24.6, 17.2], [23, 16]], '#2c6638'); b.line([13.6, 13.4], [17, 11], 0.7, '#74c47c'); b.line([13.4, 17], [16, 15.4], 0.34, '#d6e7a0'); b.line([16, 15.4], [22, 15.4], 0.34, '#d6e7a0'); b.line([22, 15.4], [24.6, 17], 0.34, '#d6e7a0');
  b.shape([[13.4, 12.6], [8.6, 7.6], [6.4, 3.6], [10.4, 5.2], [14.6, 11]], '#e0473f'); b.line([8, 5], [13.4, 11.6], 0.34, '#ffd3cc');
};
const tunic = (b: Brush): void => {
  b.layer('destination-over', () => { for (const [a, c] of [[8.2, 9.6], [6.4, 11], [10, 8.6]] as P[]) { b.line([a, c], [a + 3.4, c + 8], 0.5, '#e3c3a5'); b.poly([[a - 1, c - 0.6], [a + 0.6, c - 1.4], [a + 1.4, c + 1.4], [a, c + 1.8]], '#ffd36b'); } b.shape([[6.6, 14.6], [11, 12.8], [15, 23], [11, 25]], '#8a5a30'); b.poly([[13, 20.4], [26, 20.4], [28.6, 25], [30, 30.4], [25, 29], [19, 30.6], [13, 29], [8, 30.4], [9.4, 25]], '#2c6638'); });
  cover(b, '#5f9a4e', '#437a3a', () => { b.box(10, 25.8, 18, 1, '#6b4425'); b.box(17.8, 25.4, 2.4, 1.8, '#ffd36b'); b.line([12.4, 22.6], [22.4, 28], 0.8, '#8a5a30'); b.grain(12, 23, 14, 5, 18, '#a5cf7c'); });
};
const robe = (b: Brush): void => {
  b.layer('destination-over', () => b.poly([[12.6, 21], [25.4, 21], [28.6, 26], [30.6, 31.4], [25, 30], [19, 31.6], [13, 30], [7.4, 31.4], [9.4, 26]], '#43329f'));
  cover(b, '#5b47c8', '#43329f', () => { b.box(18.2, 24.6, 1.6, 4, '#ffd36b'); for (const [a, c] of [[13.4, 25.6], [16, 27], [22, 26.6], [24.6, 24.8]] as P[]) b.box(a, c, 0.6, 0.6, '#fff3a0'); });
  for (const d of [-1, 1]) b.shape([[19 + d * 1.2, 24.4], [19 + d * 7, 21], [19 + d * 8.6, 23.4], [19 + d * 5, 25]], '#7a68e6'); b.ball(19, 24.6, 1.1, 1.1, '#2a6f99', '#55b4dd', '#d5f4ff');
};
export type Outfit = { name: string; hat: string; armor: string; draw: (b: Brush) => void; cap: (b: Brush) => void };
export const OUTFITS: Record<ClassKey, Outfit> = {
  fighter: { name: 'Fighter', hat: 'Ironhorn Helm', armor: 'Bastion Plate', draw: (b) => ARMOR[3]!.draw(b), cap: (b) => HATS[2]!.draw(b) },
  ranger: { name: 'Ranger', hat: 'Greenwood Hood', armor: 'Trailworn Leather', draw: tunic, cap: hood },
  mage: { name: 'Mage', hat: 'Starweaver Hat', armor: 'Astral Robe', draw: robe, cap: (b) => HATS[3]!.draw(b) },
};

// ---- weapons ----
const HAND: P = [28.6, 24.6];
const turned = (r: number) => ([a, c]: P): P => { const x = a - HAND[0], y = c - HAND[1]; return [HAND[0] + x * Math.cos(r) - y * Math.sin(r), HAND[1] + x * Math.sin(r) + y * Math.cos(r)]; };
/** `far` runs from where the ghost stands (0) to right before the monster (1); `up` is pixels off the ground; `turn` is the weapon's. */
export type Pose = { far: number; up: number; turn: number };
export type Weapon = { key: string; cls: ClassKey; name: string; kind: string; feel: string; time: number; hits: number[]; pose: (t: number) => Pose; draw: (b: Brush, t: number) => void; behind?: (b: Brush, t: number) => void; fx: (g: Ctx, t: number, from: P, to: P) => void };
const still = (): Pose => ({ far: 0, up: 0, turn: 0 });
const dot = (g: Ctx, x: number, y: number, s: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s); };
const burst = (g: Ctx, [x, y]: P, t: number, cs: string[], n = 14, far = 46): void => { if (t < 0 || t > 0.4) return; const q = t / 0.4; for (let k = 0; k < n; k++) { const a = (k * 2 * Math.PI) / n + 0.3, r = 8 + far * q * (k % 3 ? 1 : 0.6); dot(g, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, q < 0.5 ? 5 : 3, cs[k % cs.length]!); } };
const cut = (g: Ctx, [x, y]: P, t: number, r: number, from: number, to: number, c: string): void => { if (t < 0 || t > 0.28) return; const q = clamp(t / 0.14); g.globalAlpha = t > 0.14 ? 1 - (t - 0.14) / 0.14 : 1; for (let k = 0; k <= 34 * q; k++) { const p = k / 34, a = from + (to - from) * p, w = Math.sin(p * Math.PI) * 9 + 2; for (let j = 0; j < w; j += 3) dot(g, x + Math.cos(a) * (r - j), y + Math.sin(a) * (r - j), 4, j < 4 ? '#fff' : c); } g.globalAlpha = 1; };
const shaft = (g: Ctx, [x, y]: P, a: number, long: number, c: string, feather: string): void => { for (let k = 0; k < long; k += 2) dot(g, x - Math.cos(a) * k, y - Math.sin(a) * k, 3, k < 5 ? '#e8eefc' : k > long - 8 ? feather : c); };
/** An arrow from the bow to the monster, for `time` seconds. */
const fly = (g: Ctx, t: number, time: number, from: P, to: P, rise: number, long: number, trail: string | null): void => { if (t < 0 || t > time) return; const at = (q: number): P => [from[0] + (to[0] - from[0]) * q, from[1] + (to[1] - from[1]) * q - Math.sin(q * Math.PI) * rise], q = t / time, p = at(q), n = at(Math.min(1, q + 0.03)); if (trail) for (let k = 1; k < 16; k++) { const b = at(Math.max(0, q - k * 0.025)); g.globalAlpha = 1 - k / 16; dot(g, b[0], b[1], 4, trail); } g.globalAlpha = 1; shaft(g, p, Math.atan2(n[1] - p[1], n[0] - p[0] || 1), long, '#8a5a30', '#e0473f'); };
const bow = (b: Brush, r: number, pull: number, thick: number, wood: string, light: string): void => {
  const X = 30, Y = 21.5, pts: P[] = []; for (let k = 0; k <= 12; k++) { const a = -1.25 + (k / 12) * 2.5; pts.push([X - r * 0.55 + Math.cos(a) * r * 0.85 - pull * 0.12 * Math.abs(a), Y + Math.sin(a) * r]); }
  for (const [w, c] of [[thick + 1, INKLINE], [thick, wood]] as [number, string][]) pts.slice(1).forEach((p, i) => b.line(pts[i]!, p, w, c)); pts.slice(1).forEach((p, i) => b.line([pts[i]![0] - 0.3, pts[i]![1]], [p[0] - 0.3, p[1]], 0.34, light));
  const hold: P = [pts[0]![0] - pull, Y]; b.line(pts[0]!, hold, 0.4, '#fff3dc'); b.line(hold, pts.at(-1)!, 0.4, '#fff3dc');
  if (pull > 0.4) { b.line(hold, [X + r * 0.45, Y], 0.8, '#8a5a30'); b.poly([[X + r * 0.45, Y - 0.9], [X + r * 0.45 + 2, Y], [X + r * 0.45, Y + 0.9]], '#e8eefc'); b.ball(hold[0], Y + 0.4, 1.2, 1.2, '#c9ac7c', '#f3e4c4', '#fff'); }
};
const haft = (b: Brush, from: P, to: P, c: string, light: string): void => { b.line(from, to, 2.3, INKLINE); b.line(from, to, 1.5, c); b.line([from[0] - 0.4, from[1]], [to[0] - 0.4, to[1]], 0.34, light); };

export const WEAPONS: Weapon[] = [
  { key: 'sword', cls: 'fighter', name: 'Moonsteel Edge', kind: 'Sword and shield', feel: 'One sure cut: +1 to hit', time: 1.3, hits: [0.5],
    pose: (t) => ({ far: along(t, [0.1, 0], [0.42, 1], [0.75, 1], [1.2, 0]), up: 0, turn: along(t, [0, 0], [0.3, -1.1], [0.42, -1.1], [0.54, 1.5], [0.8, 1.3], [1.1, 0]) }),
    behind: (b) => { b.shape([[4.4, 19.4], [9, 18], [13.6, 19.4], [13.2, 25], [9, 29.6], [4.8, 25]], '#4a78c8'); b.poly([[9, 18.4], [13.2, 19.8], [12.8, 24.8], [9, 28.8]], '#2f5aa8'); b.line([9, 19], [9, 28], 0.8, '#ffd36b'); b.line([5.4, 22.6], [12.6, 22.6], 0.8, '#ffd36b'); b.ball(9, 22.6, 1.3, 1.3, '#b8860f', '#ffd36b', '#fff'); },
    draw: (b) => { b.shape([[27.6, 21.4], [27.6, 8.4], [29, 5.4], [30.4, 8.4], [30.4, 21.4]], '#cfd8ea'); b.poly([[29, 6], [30.4, 8.4], [30.4, 21.4], [29, 21.4]], '#97a3bd'); b.line([28.2, 9], [28.2, 20.6], 0.34, '#fff'); b.line([25.4, 21.8], [32.6, 21.8], 2.2, INKLINE); b.line([25.4, 21.8], [32.6, 21.8], 1.4, '#f2bb35'); b.line([29, 23], [29, 27], 2, INKLINE); b.line([29, 23], [29, 27], 1.3, '#6b4425'); b.oval(29, 28, 1.3, 1.3, INKLINE); b.oval(29, 28, 0.9, 0.9, '#f2bb35'); },
    fx: (g, t, _f, to) => { cut(g, [to[0] - 26, to[1]], t - 0.44, 48, -1.5, 1.2, '#bcd4ff'); burst(g, to, t - 0.5, ['#fff', '#bcd4ff'], 10, 34); } },
  { key: 'axe', cls: 'fighter', name: 'Stonesplitter', kind: 'Great axe', feel: 'Wild swings: 1 to 12 damage', time: 1.6, hits: [0.72],
    pose: (t) => ({ far: along(t, [0.2, 0], [0.7, 1], [1.05, 1], [1.5, 0]), up: t < 0.2 || t > 0.7 ? 0 : Math.sin(((t - 0.2) / 0.5) * Math.PI) * 74, turn: along(t, [0, 0], [0.22, -1.2], [0.6, -1.5], [0.72, 1.7], [1.1, 1.6], [1.45, 0]) }),
    draw: (b) => { haft(b, [29, 30], [29, 5], '#75502c', '#b98f55'); for (const c of [20, 22, 27]) b.line([28.2, c], [29.8, c + 0.5], 0.4, '#3a2616'); for (const d of [-1, 1]) { const X = (n: number): number => 29 + d * n; b.shape([[X(1), 7], [X(5), 4.4], [X(7.6), 7], [X(8.2), 10.6], [X(7), 14.4], [X(4.6), 16], [X(1), 12.8]], '#aebad0'); b.poly([[X(5), 4.8], [X(7.6), 7], [X(8.2), 10.6], [X(7), 14.4], [X(4.8), 15.6], [X(6), 10.4]], '#eef3ff'); } b.ball(29, 10, 1.6, 2, '#7d1f28', '#e0473f', '#ffb0a8'); },
    fx: (g, t, _f, to) => { cut(g, [to[0] - 34, to[1] - 10], t - 0.62, 62, -2.2, 0.9, '#ffb07a'); burst(g, to, t - 0.72, ['#fff', '#ffb07a', '#ff6a4a'], 18, 60); if (t > 0.72 && t < 1.1) for (let k = 0; k < 14; k++) dot(g, to[0] - 40 + k * 6, to[1] + 62 + ((k * 7) % 5) - (k % 3) * 40 * Math.sin(((t - 0.72) / 0.38) * Math.PI) * 0.4, 5, k % 2 ? '#a9825c' : '#6a4f38'); } },
  { key: 'hammer', cls: 'fighter', name: 'Stackbreaker', kind: 'War hammer', feel: 'Even blows: 2 to 12, mostly 7', time: 1.7, hits: [0.95],
    pose: (t) => ({ far: along(t, [0.1, 0], [0.8, 1], [1.2, 1], [1.6, 0]), up: t > 0.75 && t < 0.95 ? Math.sin(((t - 0.75) / 0.2) * Math.PI) * 26 : 0, turn: t < 0.8 ? ease(t / 0.8) * Math.PI * 4 : along(t, [0.8, -0.6], [0.95, 1.6], [1.25, 1.5], [1.6, 0]) }),
    draw: (b) => { haft(b, [29, 30], [29, 9], '#75502c', '#b98f55'); b.shape([[22.6, 6], [35.4, 6], [36.4, 7.4], [36.4, 13.4], [35.4, 14.8], [22.6, 14.8], [21.6, 13.4], [21.6, 7.4]], '#8f9ab0'); b.poly([[22.6, 11.6], [36.4, 11.6], [35.4, 14.6], [22.6, 14.6]], '#6f7f99'); for (const a of [22.4, 33]) { b.box(a, 6.4, 2.6, 8, '#d9e2f3'); b.box(a, 12, 2.6, 2.4, '#aebad0'); } b.poly([[29, 7.6], [31, 10.4], [29, 13.2], [27, 10.4]], '#ffd36b'); },
    fx: (g, t, _f, to) => { const q = (t - 0.95) / 0.5; if (q > 0 && q < 1) { g.globalAlpha = 1 - q; for (let k = 0; k < 28; k++) { const a = (k * Math.PI) / 14; dot(g, to[0] + Math.cos(a) * (16 + q * 70), to[1] + 64 + Math.sin(a) * (4 + q * 15), 5, k % 2 ? '#ffe9b8' : '#ffd36b'); } g.globalAlpha = 1; } burst(g, to, t - 0.95, ['#ffd36b', '#fff'], 14, 50); } },
  { key: 'short', cls: 'ranger', name: 'Quickthorn', kind: 'Short bow', feel: 'Two light arrows a turn', time: 1.3, hits: [0.5, 0.82],
    pose: still, draw: (b, t) => bow(b, 6.4, t < 0.28 ? 3.4 * ease(t / 0.24) : t < 0.36 ? 0 : t < 0.6 ? 3.4 * ease((t - 0.36) / 0.2) : 0, 1.1, '#a9743a', '#e0b070'),
    fx: (g, t, from, to) => { fly(g, t - 0.28, 0.22, from, to, 14, 22, null); fly(g, t - 0.6, 0.22, [from[0], from[1] + 4], [to[0] + 8, to[1] + 16], 14, 22, null); burst(g, to, t - 0.5, ['#fff', '#d6e7a0'], 8, 26); burst(g, [to[0] + 8, to[1] + 16], t - 0.82, ['#fff', '#d6e7a0'], 8, 26); } },
  { key: 'long', cls: 'ranger', name: 'Farwhisper', kind: 'Long bow', feel: 'One far shot: critical from 19', time: 1.6, hits: [0.95],
    pose: (t) => ({ far: 0, up: 0, turn: along(t, [0, 0], [0.5, -0.1], [0.8, -0.1], [0.86, 0.12], [1.1, 0]) }), draw: (b, t) => bow(b, 11.4, t < 0.8 ? 5.4 * ease(t / 0.6) : 0, 1.3, '#6f8a4a', '#c9e08a'),
    fx: (g, t, from, to) => { if (t > 0.35 && t < 0.8) for (let k = 0; k < 6; k++) { const a = clock(t) * 3 + k; dot(g, from[0] + 14 + Math.cos(a) * 16 * (0.8 - t) * 2, from[1] + Math.sin(a) * 16 * (0.8 - t) * 2, 3, '#e6ff9a'); } fly(g, t - 0.8, 0.15, from, to, 4, 34, '#c9f07a'); burst(g, to, t - 0.95, ['#fff', '#c9f07a', '#6cc256'], 18, 58); } },
  { key: 'cross', cls: 'ranger', name: 'Ironlatch', kind: 'Crossbow', feel: 'Slow and exact: +2 to hit', time: 1.6, hits: [0.52],
    pose: (t) => ({ far: along(t, [0.4, 0], [0.46, -0.07], [0.9, 0]), up: 0, turn: along(t, [0, 0], [0.4, 0], [0.45, -0.35], [0.7, 0], [0.9, 0.35], [1.3, 0.35], [1.5, 0]) }),
    draw: (b, t) => { const loaded = t < 0.42 || t > 1.3, back = loaded ? 3.4 : 0; b.shape([[22.6, 22.6], [38, 21], [38, 23.2], [30, 24.4], [25, 27.4], [22.6, 26.6]], '#8a5a30'); b.line([24, 23.2], [37.4, 21.6], 0.4, '#d6a870'); for (const d of [-1, 1]) { b.line([36.4, 22], [34.4, 22 + d * 5], 1.9, INKLINE); b.line([34.4, 22 + d * 5], [31.8, 22 + d * 7.4], 1.7, INKLINE); b.line([36.4, 22], [34.4, 22 + d * 5], 1.1, '#aebad0'); b.line([34.4, 22 + d * 5], [31.8, 22 + d * 7.4], 0.9, '#e8eefc'); b.line([31.8, 22 + d * 7.4], [32 - back, 22], 0.4, '#fff3dc'); } if (loaded) { b.line([29, 21.4], [39, 20.6], 1, '#59627a'); b.poly([[39, 19.4], [41.4, 20.4], [39, 21.8]], '#e8eefc'); } },
    fx: (g, t, from, to) => { fly(g, t - 0.42, 0.1, [from[0] + 24, from[1]], to, 0, 20, '#dfe6f5'); burst(g, to, t - 0.52, ['#fff', '#dfe6f5', '#ffd36b'], 16, 44); } },
  { key: 'wand', cls: 'mage', name: 'Sparkwillow', kind: 'Wand', feel: 'Three small sparks a turn', time: 1.4, hits: [0.72, 0.86, 1],
    pose: (t) => ({ far: 0, up: 0, turn: along(t, [0, 0], [0.18, -0.9], [0.32, 0.7], [0.5, 0.5], [0.9, 0]) }),
    draw: (b, t) => { b.line([28.6, 27], [31.6, 14.6], 1.9, INKLINE); b.line([28.6, 27], [31.6, 14.6], 1.2, '#6b4425'); b.line([28.4, 26], [31.2, 15], 0.34, '#c99a66'); const big = t > 0.1 && t < 0.4 ? 1.3 : 1; b.shape([[32, 14 - 3.4 * big], [32.9, 13], [32 + 3 * big, 13.2], [33, 14.4], [33.4, 17], [31.8, 15.2], [29.4, 16.2], [30.6, 14], [29, 12], [31.2, 12.6]], '#ffe680'); b.box(31.5, 13, 1, 1, '#fff'); },
    fx: (g, t, from, to) => { for (let k = 0; k < 3; k++) { const c = ['#ff9ae0', '#8fe0ff', '#ffe680'][k]!, start = 0.3 + k * 0.14, end: P = [to[0] - 8 + k * 10, to[1] - 14 + k * 14], q = (t - start) / 0.42; if (q >= 0 && q <= 1) for (let j = 0; j < 14; j++) { const p = clamp(q - j * 0.022), side = Math.sin(p * Math.PI) * (k - 1 || 0.35) * 40; g.globalAlpha = 1 - j / 14; dot(g, from[0] + (end[0] - from[0]) * p, from[1] - 12 + (end[1] - from[1] + 12) * p + side, j ? 4 : 8, j ? c : '#fff'); } g.globalAlpha = 1; burst(g, end, t - start - 0.42, ['#fff', c], 9, 28); } } },
  { key: 'staff', cls: 'mage', name: 'Stormroot', kind: 'Staff', feel: 'One lightning bolt from the sky', time: 1.7, hits: [0.85],
    pose: (t) => ({ far: 0, up: along(t, [0.1, 0], [0.5, 16], [0.85, 16], [1, 0]), turn: along(t, [0, 0], [0.4, -0.25], [0.8, -0.25], [0.9, 0.3], [1.3, 0]) }),
    draw: (b, t) => { haft(b, [29, 31], [29, 10], '#6b4a7a', '#b996d8'); for (const d of [-1, 1]) b.shape([[29 + d * 0.6, 12], [29 + d * 4, 9.4], [29 + d * 3.8, 5], [29 + d * 2.4, 8.4], [29 + d * 0.6, 9.8]], '#6b4a7a'); const hot = t > 0.2 && t < 1; b.ball(29, 5.6, hot ? 3.2 : 2.6, hot ? 3.4 : 2.8, '#8f6ae0', hot ? '#e6d0ff' : '#b98bff', '#fff'); },
    fx: (g, t, from, to) => {
      if (t > 0.25 && t < 0.85) for (let k = 0; k < 10; k++) { const q = (t * 2.2 + k / 10) % 1, a = k * 2.4; dot(g, from[0] + 2 + Math.cos(a) * 34 * (1 - q), from[1] - 52 + Math.sin(a) * 30 * (1 - q), 3, k % 2 ? '#e6d0ff' : '#b98bff'); }
      if (t > 0.35 && t < 1.25) { g.globalAlpha = clamp((t - 0.35) * 4) * clamp((1.25 - t) * 5); for (const [a, c, r] of [[-26, 4, 14], [-8, -4, 19], [14, 0, 17], [30, 6, 12], [2, 8, 20]] as [number, number, number][]) ell(g, to[0] + a, to[1] - 128 + c, r * 1.3, r * 0.7, a % 4 ? '#4a4566' : '#5f5a80'); g.globalAlpha = 1; }
      if (t > 0.85 && t < 1.12 && Math.floor(t * 22) % 3) { let x = to[0], y = to[1] - 116; const pts: P[] = [[x, y]]; for (let k = 1; k <= 7; k++) { y = to[1] - 116 + (k / 7) * 126; x = to[0] + (k < 7 ? (((k * 37 + Math.floor(t * 22) * 13) % 34) - 17) : 0); pts.push([x, y]); } for (const [w, c] of [[11, '#8f6ae0'], [7, '#d9c4ff'], [3, '#fff']] as [number, string][]) pts.slice(1).forEach(([a, c2], i) => { const [p, q] = pts[i]!; for (let s = 0; s <= 1; s += 0.08) dot(g, p + (a - p) * s, q + (c2 - q) * s, w, c); }); }
      burst(g, [to[0], to[1] + 8], t - 0.87, ['#fff', '#d9c4ff', '#8f6ae0'], 18, 60); } },
  { key: 'sphere', cls: 'mage', name: 'Eye of Tides', kind: 'Sphere', feel: 'A steady beam: half damage on a miss', time: 1.6, hits: [0.62, 0.82, 1.02],
    pose: (t) => ({ far: 0, up: along(t, [0, 0], [0.4, 8], [1.1, 8], [1.4, 0]), turn: 0 }),
    draw: (b, t) => { const y = 16 - along(t, [0, 0], [0.4, 4], [1.1, 4], [1.5, 0]) + Math.sin(clock(t) * 3) * 0.5, r = along(t, [0, 3.6], [0.5, 4.8], [1.1, 4.8], [1.4, 3.6]); for (let k = 0; k < 6; k++) { const a = clock(t) * 3 + (k * Math.PI) / 3; if (Math.sin(a) < 0) b.box(32 + Math.cos(a) * (r + 2.6), y + Math.sin(a) * 2, 0.9, 0.9, '#bdf3ff'); } b.ball(32, y, r, r, '#1f6f8f', '#3fc0d8', '#e6ffff'); b.oval(32.8, y + 1, r * 0.45, r * 0.3, '#8ff0f0'); for (let k = 0; k < 6; k++) { const a = clock(t) * 3 + (k * Math.PI) / 3; if (Math.sin(a) >= 0) b.box(32 + Math.cos(a) * (r + 2.6), y + Math.sin(a) * 2, 0.9, 0.9, '#fff'); } },
    fx: (g, t, from, to) => { if (t < 0.5 || t > 1.15) return; const x = from[0] + 12, y = from[1] - 34, n = 60, wide = 1 - Math.abs(t - 0.82) / 0.42, reach = clamp((t - 0.5) / 0.12); for (const [w, c] of [[13, 'rgba(63,192,216,.55)'], [8, '#8ff0f0'], [3, '#fff']] as [number, string][]) for (let k = 0; k <= n * reach; k++) { const q = k / n; dot(g, x + (to[0] - x) * q, y + (to[1] - y) * q + Math.sin(q * 20 - t * 40) * 3, Math.max(2, w * (0.4 + 0.6 * wide)), c); } for (const h of [0.62, 0.82, 1.02]) burst(g, to, t - h, ['#fff', '#8ff0f0'], 10, 34); } },
];
let beat = 0; const clock = (t: number): number => beat + t;
/** The clock for what never rests, like the stars round the sphere. */
export const tick = (n: number): void => { beat = n; };

/** One ghost in the clothes of its class, `t` seconds into its attack; below 0 it only holds the weapon. */
const made = new Map<string, HTMLCanvasElement>();
export function hero(look: string, cls: ClassKey | null, weapon: Weapon | null, t = -1, face: Face = 'plain'): HTMLCanvasElement {
  const lively = weapon?.key === 'sphere', at = Math.round((t < 0 ? 0 : t) * 24) / 24, key = `${look} ${cls} ${weapon?.key} ${at} ${face}`, old = lively ? undefined : made.get(key); if (old) return old;
  const c = document.createElement('canvas'), w = GW * S, h = GH * S; c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true })!;
  const put = (f: (p: P) => P = (p) => p): Brush => brush(x, S, (p) => { const [a, d] = f(p); return [a + OX, d + OY]; }), b = put();
  body(b, look, face); if (cls) { OUTFITS[cls].draw(b); OUTFITS[cls].cap(put(([a, d]) => [a, d - 0.7])); }
  if (weapon) { weapon.behind?.(b, at); weapon.draw(put(turned(weapon.pose(at).turn)), at); if (weapon.key !== 'sphere') { const col = colourOf(look); b.ball(HAND[0], HAND[1], 1.8, 1.7, col.a, col.t, '#fff'); } }
  outline(x, w, h); if (!lively) { if (made.size > 900) made.clear(); made.set(key, c); } return c;
}
/** A weapon, a hat or an armor alone, cut to its size, as an image address. */
export function sign(what: Weapon | ClassKey, part: 'cap' | 'draw' = 'cap'): string {
  const c = document.createElement('canvas'), w = GW * S, h = GH * S; c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true })!, b = brush(x, S, ([a, d]) => [a + OX, d + OY]);
  if (typeof what !== 'string') { what.behind?.(b, 0); what.draw(b, 0); outline(x, w, h); } else if (part === 'cap') { OUTFITS[what].cap(b); outline(x, w, h); } else { body(b, 'tinker-b', 'plain'); OUTFITS[what].draw(b); outline(x, w, h); x.clearRect(0, 0, w, (21 + OY) * S); }
  const d = x.getImageData(0, 0, w, h).data; let l = w, t = h, r = 0, u = 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3]! > 40) { l = Math.min(l, i); r = Math.max(r, i); t = Math.min(t, j); u = Math.max(u, j); }
  const o = document.createElement('canvas'); o.width = r - l + 1; o.height = u - t + 1; o.getContext('2d')!.drawImage(c, -l, -t); return o.toDataURL();
}
