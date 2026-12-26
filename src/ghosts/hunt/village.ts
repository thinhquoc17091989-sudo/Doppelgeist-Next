/**
 * The village of the first start. A dragon burned it; each of the first three results a person finds right builds one
 * house again. Drawn behind the ghosts on the Hunt, and in the scene before the first session (../first.ts).
 */
import type { Ctx } from './brush';

/** Where the houses stand on the ground: x, how far below its edge, width, height, roof, and what makes each ruin its own. */
export type Home = { x: number; y: number; w: number; h: number; roof: string; seed: number };
export const HOMES: Home[] = [{ x: 14, y: 22, w: 76, h: 50, roof: '#b5483a', seed: 3 }, { x: 106, y: 14, w: 62, h: 44, roof: '#4a78a8', seed: 11 }, { x: 184, y: 17, w: 72, h: 47, roof: '#c08a3a', seed: 23 }];
/** How many stand again: the days with a commit, and the results that worked, since the village burned. */
export const rebuilt = (worked: number, from: number): number => Math.max(0, Math.min(HOMES.length, Math.floor(worked - from)));

export const noise = (n: number): number => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const rect = (g: Ctx, x: number, y: number, w: number, h: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

/** Flames with smoke over them. `strong` 1 is a house on fire, 0 is out. */
export function fire(g: Ctx, x: number, y: number, wide: number, tall: number, strong: number, clock: number): void {
  if (strong <= 0) return; const all = tall * strong;
  for (let k = 0; k < 9; k++) { const a = (clock * 0.22 + k / 9) % 1, s = 8 + a * 20; g.globalAlpha = (1 - a) * 0.35 * strong; rect(g, x - s / 2 + Math.sin(k * 3 + a * 4) * 9 + a * 24, y - all * 0.8 - a * 105, s, s, '#1b1220'); } g.globalAlpha = 1;
  for (const [part, c] of [[1, '#c2331f'], [0.74, '#f0702a'], [0.45, '#ffc24a'], [0.2, '#fff0b0']] as const) for (let i = -wide / 2; i < wide / 2; i += 4) { const h = all * part * (1 - Math.abs(i / (wide / 2)) ** 2) * (0.62 + 0.38 * Math.sin(clock * 9 + i * 0.55 + Math.sin(clock * 5 + i))); if (h > 2) rect(g, x + i, y - h, 4, h, c); }
}
/** One house. `whole` 0 is a black ruin, 1 is as good as new. */
export function house(g: Ctx, { x, w, h, roof, seed }: Home, y: number, whole: number): void {
  const good = whole > 0.5, wall = good ? '#d9c3a0' : '#54434a', beam = good ? '#7a5236' : '#2c2028', top = good ? roof : '#30222c', high = Math.round(w * 0.5), post = h * (good ? 1 : 0.55);
  for (let i = 0; i < w; i += 4) { const cut = whole >= 1 ? 0 : Math.round(((1 - whole) * noise(seed + i) * h * 0.55) / 4) * 4, wide = Math.min(4, w - i); rect(g, x + i, y - h + cut, wide, h - cut, wall); if (cut < 8) rect(g, x + i, y - h + cut, wide, 4, beam); }
  for (const i of [0, w / 2 - 2, w - 4]) rect(g, x + i, y - post, 4, post, beam);
  rect(g, x + w * 0.62, y - 24, 14, 24, beam); rect(g, x + 12, y - h * 0.7, 12, 12, good ? '#ffd98a' : '#ff8a3a');
  for (let r = 0; r < high; r += 4) { const half = (r / high) * (w / 2 + 8); for (let i = -half; i < half; i += 4) if (whole >= 1 || (noise(seed * 3 + Math.round(i / 12) + r) < whole + 0.3 && i < half * (whole + 0.25))) rect(g, x + w / 2 + i, y - h - high + r, 4, 4, (r / 4) % 3 === 2 ? beam : top); }
}
/** The village on the Hunt. `whole` says for each house how far it stands; ruins still smoulder. */
export function village(g: Ctx, floor: number, whole: number[], clock: number): void {
  HOMES.forEach((o, i) => { const up = whole[i] ?? 0, y = floor + o.y; house(g, o, y, up); fire(g, o.x + o.w * 0.45, y - o.h * 0.3, o.w * 0.6, 34, 0.7 * (1 - up), clock + i * 7); });
}
