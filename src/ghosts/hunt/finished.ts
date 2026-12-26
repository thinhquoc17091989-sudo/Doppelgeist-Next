/**
 * What a ghost does when its work is over. One whose result nobody looked at yet stands behind the fight and holds up a
 * sign; one that was checked sits at the camp fire. Neither fights, is hit, or earns anything.
 */
import type { Ctx } from './brush';
import { fire, noise } from './village';

type P = [number, number];
const rect = (g: Ctx, x: number, y: number, w: number, h: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
/** How long a ghost jumps for joy. */
export const CHEERS = 1.3;
export type Part = 'fights' | 'done' | 'rests';
/** Where the fire burns, and how large the ghosts and the fire are drawn. */
export type Camp = { fire: P; size: number; burns: number };
/** With nobody else on the field the camp is in front. Otherwise it is small, in the far corner, and leaves the room to the fight. */
const NEAR: Camp = { fire: [134, 338], size: 1, burns: 1 }, FAR: Camp = { fire: [90, 250], size: 2 / 3, burns: 0.45 }, far = (parts: Part[]): boolean => parts.some((p) => p !== 'rests');
export const campOf = (parts: Part[]): Camp => (far(parts) ? FAR : NEAR);
const ALL: P[] = [[70, 268], [185, 258], [300, 268], [128, 334], [250, 334]];
const SEATS: P[] = [[54, 322], [216, 326], [134, 284], [46, 262], [222, 266]], CORNER: P[] = [[43, 249], [137, 251], [90, 228], [172, 240]];
/** Where everybody stands: who fights in front with room to the monster, who shows a result behind them, who rests at the fire on the left. */
export function placesFor(parts: Part[]): P[] {
  const n = { fights: 0, done: 0, rests: 0 }, all = { fights: 0, done: 0, rests: 0 }; for (const p of parts) all[p]++; if (all.fights === parts.length) return parts.map((_, i) => ALL[i]!);
  const of = {
    fights: (!all.done ? [[262, 302], [172, 334], [340, 334], [96, 334]] : [[all.rests ? 306 : 322, 304], [236, 334], [372, 334], [140, 334]]) as P[],
    done: (!all.rests ? [[237, 262], [141, 262], [46, 262], [190, 334], [94, 334]] : all.fights ? [[214, 262], [126, 334], [226, 334]] : [[214, 262], [310, 262], [126, 334], [226, 334]]) as P[],
    rests: far(parts) ? CORNER : SEATS,
  }; return parts.map((p) => of[p][n[p]++]!);
}
/** One step of the walk from `at` to `to`. */
export function walk(at: P, to: P, dt: number): P { const d = Math.hypot(to[0] - at[0], to[1] - at[1]), go = 130 * dt; return d <= go || d > 900 ? to : [at[0] + ((to[0] - at[0]) / d) * go, at[1] + ((to[1] - at[1]) / d) * go]; }
/** How high a ghost that is glad since `t` seconds is off the ground. */
export const hop = (t: number): number => (t >= 0 && t < CHEERS ? Math.abs(Math.sin((t / CHEERS) * Math.PI * 3)) * 16 : 0);

const STONES = ['#8d8a96', '#74717f', '#a19eaa'];
/** One stone of the ring, lit from the fire's side. */
function pebble(g: Ctx, x: number, y: number, s: number, k: number, front: boolean): void {
  const w = Math.round((9 + noise(k) * 4) * s), h = Math.round((6 + noise(k + 9) * 3) * s), c = STONES[k % 3]!; rect(g, x - w / 2 - 1, y - h, w + 2, h + 1, '#2a2632'); rect(g, x - w / 2, y - h - 1, w, h + 1, c); rect(g, x - w / 2 + 1, y - h - 1, w - 2, Math.max(1, 2 * s), front ? '#c9c4cf' : '#e6a45e'); rect(g, x - w / 2, y - 1, w, 1, '#55525f');
}
/** A log from one point to the other, with the pale cut at its end. */
function log(g: Ctx, [ax, ay]: P, [bx, by]: P, s: number): void {
  const n = Math.ceil(Math.abs(bx - ax) / 2), t = Math.round(7 * s); for (let i = 0; i <= n; i++) { const x = ax + ((bx - ax) * i) / n, y = ay + ((by - ay) * i) / n; rect(g, x, y - t / 2 - 1, 3, t + 2, '#2c1a12'); } 
  for (let i = 0; i <= n; i++) { const x = ax + ((bx - ax) * i) / n, y = ay + ((by - ay) * i) / n; rect(g, x, y - t / 2, 3, t, i % 5 === 3 ? '#5c3620' : '#7d4c2b'); rect(g, x, y - t / 2, 3, Math.max(1, 2 * s), '#a0673c'); }
  rect(g, ax - 1, ay - t / 2, 3 * s, t, '#e0b27a'); rect(g, ax, ay - 1, Math.max(1, s), 2, '#a8763f');
}
/** A ring of stones with crossed logs in it, and the fire on them. `s` is its size, 1 on the page. */
export function campfire(g: Ctx, x: number, y: number, s: number, clock: number): void {
  g.globalAlpha = 0.16 + 0.04 * Math.sin(clock * 7); for (const [w, h] of [[104, 26], [72, 18]] as const) { g.fillStyle = '#ffb04a'; g.beginPath(); g.ellipse(x, y, w * 0.5 * s, h * 0.5 * s, 0, 0, Math.PI * 2); g.fill(); } g.globalAlpha = 1;
  g.fillStyle = '#2b2024'; g.beginPath(); g.ellipse(x, y, 25 * s, 8 * s, 0, 0, Math.PI * 2); g.fill();
  const ring = (k: number): P => { const a = (k / 11) * Math.PI * 2 + 0.28; return [x + Math.cos(a) * 28 * s, y + 3 * s + Math.sin(a) * 9 * s]; }, l = Array.from({ length: 11 }, (_, k) => ({ k, p: ring(k) })).sort((a, b) => a.p[1] - b.p[1]);
  for (const { k, p } of l.filter((o) => o.p[1] < y + 3 * s)) pebble(g, p[0], p[1], s, k, false);
  log(g, [x - 19 * s, y + 1 * s], [x + 12 * s, y - 9 * s], s); fire(g, x, y - 3 * s, 32 * s, 42 * s, 1, clock); log(g, [x + 19 * s, y + 2 * s], [x - 12 * s, y - 6 * s], s); fire(g, x, y - 4 * s, 16 * s, 17 * s, 1, clock + 3);
  for (const { k, p } of l.filter((o) => o.p[1] >= y + 3 * s)) pebble(g, p[0], p[1], s, k, true);
}

/** The sign over a ghost at x with its feet at y: its work is done, and what XP waits for a word about it. */
export function board(g: Ctx, x: number, y: number, xp: string, small: boolean, clock: number): void {
  const up = Math.round(Math.sin(clock * 2.4 + x) * 2), wide = small ? 48 : 90, tall = small ? 17 : 33, top = y - (small ? 103 : 148) + up; x = Math.round(x);
  rect(g, x - 3, top + tall, 6, 60, '#3c2413'); rect(g, x - 2, top + tall, 4, 60, '#8a5a31'); rect(g, x - wide / 2 - 2, top - 2, wide + 4, tall + 4, '#3c2413'); rect(g, x - wide / 2, top, wide, tall, '#d69a58'); rect(g, x - wide / 2, top, wide, 2, '#edbd80'); if (!small) { rect(g, x - wide / 2, top + 16, wide, 1, '#b67a40'); for (const side of [-1, 1]) for (const dy of [5, 26]) rect(g, x + side * (wide / 2 - 5) - 1, top + dy, 2, 2, '#6d4524'); }
  g.textAlign = 'center'; g.fillStyle = '#2c1709'; g.font = `bold ${small ? 11 : 13}px Consolas, monospace`; g.fillText('Done!', x, top + (small ? 12 : 13)); if (!small) { g.font = 'bold 11px Consolas, monospace'; g.fillText(xp ? `${xp} XP waits` : 'Take a look', x, top + 27); }
}
/** The weapons with an edge to sharpen, and those that have it only at the top. The others are polished. */
const EDGED = new Set(['sword', 'axe', 'daggers', 'wakizashi', 'shuriken', 'great', 'spear', 'glaive']), POLES = new Set(['axe', 'spear', 'glaive']);
/** A round hand in the ghost's colour. */
function palm(g: Ctx, x: number, y: number, c: string): void { rect(g, x - 5, y - 3, 11, 7, '#241c2c'); rect(g, x - 3, y - 5, 7, 11, '#241c2c'); rect(g, x - 4, y - 3, 9, 7, c); rect(g, x - 3, y - 4, 7, 9, c); rect(g, x - 2, y - 3, 3, 3, '#fff'); }
/** Looks after a weapon that covers the points `l` of the field, beside a ghost at x: a whetstone along the edge with sparks, or a cloth and a shine. `hand` is the ghost's colour. */
export function tend(g: Ctx, arm: string, l: P[], x: number, side: number, hand: string, clock: number): void {
  const out = l.filter((p) => (p[0] - x) * side > 8); if (!out.length) return; const edged = EDGED.has(arm), ys = out.map((p) => p[1]), top = Math.min(...ys), tall = Math.max(...ys) - top, long = tall * (POLES.has(arm) ? 0.4 : 0.6);
  const beat = (clock * 0.55) % 1, down = beat < 0.6, q = down ? beat / 0.6 : 1 - (beat - 0.6) / 0.4, y = top + 5 + q * long, row = out.filter((p) => Math.abs(p[1] - y) < 5).map((p) => p[0]); if (!row.length) return;
  const far = side > 0 ? Math.max(...row) : Math.min(...row), mid = row.reduce((a, b) => a + b, 0) / row.length;
  if (!edged) { // The shine runs over it now and then
    const at = ((clock * 0.35) % 1) * 2.4 * tall; for (const p of out) if (Math.abs(p[1] - top + (p[0] - mid) * side * 0.6 - at) < 5) { g.globalAlpha = 0.75; rect(g, p[0] - 2, p[1] - 2, 4, 4, '#fff'); } g.globalAlpha = 1;
    const rub = mid + Math.sin(clock * 11) * 4; rect(g, rub - 10, y - 7, 20, 14, '#3c2413'); rect(g, rub - 9, y - 6, 18, 12, '#fff7e6'); rect(g, rub - 9, y + 2, 18, 2, '#e0563f'); rect(g, rub - 7, y + 6, 4, 3, '#fff7e6'); rect(g, rub + 2, y + 6, 5, 4, '#fff7e6'); palm(g, rub, y - 3, hand); return;
  }
  const near = far - side * 5, end = far + side * 13, a = Math.min(near, end), w = Math.abs(end - near); rect(g, a - 1, y - 5, w + 2, 11, '#241c2c'); rect(g, a, y - 4, w, 9, '#aeb7c6'); rect(g, a, y - 4, w, 3, '#eef3fa'); rect(g, a, y + 3, w, 2, '#7c8596'); palm(g, end, y + 1, hand);
  if (down) { // It strikes sparks on its way down
    const s = 3 + Math.floor(clock * 14) % 2 * 3; for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) rect(g, near + dx * s - 1, y + 7 + dy * s, 3, 3, '#ffe08a'); rect(g, near - 2, y + 6, 5, 5, '#fff');
    for (let i = 0; i < 10; i++) { const f = (clock * 2.2 + i / 10) % 1, z = f < 0.5 ? 4 : 2; rect(g, near + side * (noise(i) * 34 - 6) * f, y + 8 + f * f * 34 - noise(i + 20) * f * 16, z, z, ['#fff', '#ffe08a', '#ff9a3c'][i % 3]!); }
  }
}
/** What one does at the fire besides a nap or looking after its weapon: it roasts a marshmallow. `to` is where the fire burns. */
export function roast(g: Ctx, x: number, y: number, to: P): void {
  const side = x < to[0] ? 1 : -1;
  const a: P = [x + side * 14, y - 18], b: P = [to[0] - side * 9, to[1] - 34]; for (let i = 0; i <= 20; i++) rect(g, a[0] + ((b[0] - a[0]) * i) / 20, a[1] + ((b[1] - a[1]) * i) / 20, 3, 2, '#8a5a31'); rect(g, b[0] - 5, b[1] - 5, 10, 9, '#3c2413'); rect(g, b[0] - 4, b[1] - 4, 8, 7, '#fff3e0'); rect(g, b[0] - 4, b[1] + 1, 8, 2, '#d9a066');
}
