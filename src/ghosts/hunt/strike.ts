/**
 * The Commit Strike: a commit runs as a branch through the sky, becomes a seal, and is stamped on the monster.
 * Only drawing; what it does to the monster is in view.ts. Times are seconds since it began.
 */
import { ell, INKLINE, type Ctx } from './brush';
import { more, MOST } from './queue';

/** The seal is whole, it falls, it lands, a beaten monster is gone, and all of it is over. */
export const SEAL = 1.25, FALL = 1.6, LAND = 1.8, GONE = 2.5, OVER = 3.6;
const TEAL = '#3fd6c6', PALE = '#d5fff6', VIOLET = '#b98bff';
type P = [number, number];
export type Look = { t: number; from: P; to: P; tall: number; w: number; h: number; small: boolean; calm: boolean; text: string; damage: string; /** Where the damage is written, when not over the monster. */ mark?: P; /** Something else falls on the monster: the seal only opens, and is gone. */ plain?: boolean; /** How many commits strike together. */ n?: number };

const ease = (n: number): number => { const k = Math.max(0, Math.min(1, n)); return k * k * (3 - 2 * k); };
const box = (g: Ctx, x: number, y: number, w: number, h: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
function words(g: Ctx, text: string, x: number, y: number, c: string, size: number): void {
  g.font = `bold ${size}px Consolas, monospace`; g.textAlign = 'center'; g.fillStyle = INKLINE;
  for (const [a, b] of [[2, 2], [-1, 0], [1, 0], [0, -1], [0, 1]] as P[]) g.fillText(text, x + a, y + b);
  g.fillStyle = c; g.fillText(text, x, y);
}
/** How flat and wide the monster is pressed: [width, height]. A beaten one stays flat. */
export function squash(t: number, beaten: boolean): P {
  const k = t - LAND; if (k < 0) return [1, 1];
  if (beaten) return [1.35, 0.14];
  if (k > 0.8) return [1, 1];
  const n = Math.exp(-5 * k) * Math.cos(k * 16); return [1 + 0.3 * n, 1 - 0.5 * n];
}
/** The sky goes dark behind everybody: the colour, and how much of it. */
export const DARK = '#0e0a2c';
export const dimmed = (t: number): number => 0.5 * Math.min(1, t / 0.3) * Math.min(1, Math.max(0, (OVER - t) / 0.5));
export function dim(g: Ctx, l: Look): void { g.globalAlpha = dimmed(l.t); box(g, -3000, -3000, 9000, 9000, DARK); g.globalAlpha = 1; }
/** How high the ghost that strikes jumps. */
export const jump = (t: number): number => (t < 0.7 ? Math.sin((t / 0.7) * Math.PI) * 20 : t > LAND && t < LAND + 0.5 ? Math.sin(((t - LAND) / 0.5) * Math.PI) * 8 : 0);

const range = (n: number): number[] => [...Array(n).keys()];
function seal(g: Ctx, x: number, y: number, r: number, spin: number, n = 1): void {
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2 + spin; box(g, x + Math.cos(a) * (r + 3) - 3, y + Math.sin(a) * (r + 3) - 3, 6, 6, INKLINE); box(g, x + Math.cos(a) * (r + 2) - 2, y + Math.sin(a) * (r + 2) - 2, 4, 4, k % 2 ? PALE : TEAL); }
  ell(g, x, y, r + 2, r + 2, INKLINE); ell(g, x, y, r, r, TEAL); ell(g, x, y, r * 0.78, r * 0.78, '#14545a'); if (n > 1) words(g, `×${n}`, x, y + r * 0.3, PALE, Math.round(r * (n > 9 ? 0.72 : 0.9))); else check(g, x, y, r, PALE);
}
function check(g: Ctx, x: number, y: number, r: number, c: string): void {
  const s = Math.max(3, Math.round(r / 5)), line = (a: P, b: P): void => { for (let k = 0; k <= 12; k++) box(g, x + r * (a[0] + ((b[0] - a[0]) * k) / 12) - s / 2, y + r * (a[1] + ((b[1] - a[1]) * k) / 12) - s / 2, s, s, c); };
  line([-0.4, 0.02], [-0.1, 0.34]); line([-0.1, 0.34], [0.42, -0.32]);
}

/** The branch, the seal, and what flies when it lands. Over everybody. */
export function drawStrike(g: Ctx, l: Look): void {
  const { t, from, to, w, small, n: all = 1 } = l, r = (small ? 17 : 27) * (1 + 0.13 * more(all)), high = small ? 34 : 62, top = to[1] - l.tall;
  // the branch: up from the ghost, along the sky with a side branch that joins again, to above the monster
  const x = (k: number): number => from[0] + (to[0] - from[0]) * k, side = small ? 13 : 24;
  const main: P[] = [from, [x(0.16), high], [x(0.34), high], [x(0.78), high], [to[0], high]], off: P[] = [[x(0.34), high], [x(0.46), high - side], [x(0.64), high - side], [x(0.78), high]];
  const fade = t < LAND ? 1 : Math.max(0, 1 - (t - LAND) / 0.12), grown = ease((t - 0.15) / (SEAL - 0.35));
  if (fade > 0) {
    g.globalAlpha = fade;
    const run = (pts: P[], start: number, end: number, c: string): void => {
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i]!, b = pts[i + 1]!, k0 = start + ((end - start) * i) / (pts.length - 1), k1 = start + ((end - start) * (i + 1)) / (pts.length - 1), part = Math.max(0, Math.min(1, (grown - k0) / (k1 - k0))); if (!part) return;
        const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3); for (let n = 0; n <= steps * part; n++) { const px = a[0] + ((b[0] - a[0]) * n) / steps, py = a[1] + ((b[1] - a[1]) * n) / steps; box(g, px - 3, py - 3, 6, 6, INKLINE); }
        for (let n = 0; n <= steps * part; n++) { const px = a[0] + ((b[0] - a[0]) * n) / steps, py = a[1] + ((b[1] - a[1]) * n) / steps; box(g, px - 2, py - 2, 4, 4, c); }
      }
      pts.forEach((p, i) => { const k = start + ((end - start) * i) / (pts.length - 1); if (!i || grown < k) return; const pop = Math.max(0, 1 - (grown - k) * 9), n = (small ? 5 : 7) + pop * 5; ell(g, p[0], p[1], n + 2, n + 2, INKLINE); ell(g, p[0], p[1], n, n, c); ell(g, p[0], p[1], n - 3, n - 3, '#fff'); });
    };
    run(off, 0.5, 0.78, VIOLET); run(main, 0, 1, TEAL); g.globalAlpha = 1;
  }
  // several commits: each is a small seal on the branch, and they slide together while the number counts up
  const row = Math.min(MOST, all), joins = (i: number): number => ease((t - 0.92 - (row - 1 - i) * 0.05) / 0.26);
  const got = all > 1 ? Math.max(1, Math.round((all * range(row).filter((i) => joins(i) > 0.9).length) / row)) : 1;
  if (all > 1 && t < 1.4) for (const i of range(row)) { const since = t - 0.3 - i * 0.12, p = ease(since / 0.16), q = joins(i), at = x(0.3 + (0.56 * i) / (row - 1)); if (p > 0 && q < 1) seal(g, at + (to[0] - at) * q, high, (small ? 8 : 13) * p * (1 + 0.3 * Math.sin(Math.PI * Math.min(1, since / 0.3))), t * 3); }
  // the last commit swells to a seal, hangs for a moment, and falls
  const size = r * (t < SEAL ? ease((t - SEAL + 0.4) / 0.4) : l.plain ? 1 - ease((t - SEAL) / (FALL - SEAL)) : 1), hang = high + (small ? 4 : 0);
  if (size > 2 && t < LAND) {
    const k = Math.max(0, (t - FALL) / (LAND - FALL)), y = hang + (to[1] - l.tall * 0.5 - hang) * k * k;
    if (k > 0) for (let n = 0; n < 5; n++) box(g, to[0] - r + n * r * 0.45, hang - 6, 3, Math.max(0, y - hang), n % 2 ? TEAL : PALE);
    seal(g, to[0], y, size, k ? 0 : t * 3, got);
  }
  const k = t - LAND; if (k < 0) return;
  if (k < 0.1 && !l.calm) box(g, -3000, -3000, 9000, 9000, 'rgba(190,255,244,.4)');
  // a ring along the ground, and the lines of the commit: added ones green, removed ones red
  if (k < 0.7) for (let ring = 0; ring < (all > 1 ? 3 : 2); ring++) { const far = (k * (small ? 230 : 330)) / (1 + ring * 0.6); g.globalAlpha = 1 - k / 0.7; for (let n = 0; n < 44; n++) { const a = (n / 44) * Math.PI * 2; box(g, to[0] + Math.cos(a) * far - 3, to[1] - 4 + Math.sin(a) * far * 0.22 - 2, 6, 4, ring ? TEAL : PALE); } g.globalAlpha = 1; }
  if (k < 1.3) for (let n = 0; n < 18 + 7 * more(all); n++) {
    const vx = (((n * 47) % 100) / 50 - 1) * (small ? 95 : 160), up = (small ? 50 : 90) + ((n * 37) % 100) * (small ? 0.9 : 1.6), px = to[0] + vx * k, py = Math.min(to[1] + 6, to[1] - l.tall * 0.3 - up * k + (small ? 170 : 260) * k * k), s = small ? 3 : 4, plus = n % 3 !== 0;
    g.globalAlpha = Math.min(1, (1.3 - k) * 3); for (const [grow, c] of [[1, INKLINE], [0, plus ? '#5fe08a' : '#ff6a5a']] as [number, string][]) { box(g, px - s * 1.5 - grow, py - s / 2 - grow, s * 3 + grow * 2, s + grow * 2, c); if (plus) box(g, px - s / 2 - grow, py - s * 1.5 - grow, s + grow * 2, s * 3 + grow * 2, c); } g.globalAlpha = 1;
  }
  // its mark stays on the monster for a moment
  if (k < 1.3) { g.globalAlpha = Math.min(1, (1.3 - k) * 1.6) * 0.9; check(g, to[0], to[1] - l.tall * 0.45, r * 1.15, INKLINE); check(g, to[0] - 1, to[1] - l.tall * 0.45 - 1, r, PALE); g.globalAlpha = 1; }
  const pop = k < 0.14 ? 1.35 - k * 2.5 : 1, mid = small ? Math.max(118, w / 2 - 30) : w / 2 - 40, y = small ? 24 : 74; g.globalAlpha = Math.min(1, (OVER - t) * 3);
  words(g, all > 1 ? `COMMIT STRIKE ×${all}` : 'COMMIT STRIKE!', mid, y, TEAL, Math.round((small ? 20 : 34) * pop)); if (l.text) { const most = small ? Math.floor(w / 8) : 60; words(g, `“${l.text.length > most ? `${l.text.slice(0, most - 1)}…` : l.text}”`, mid, y + (small ? 15 : 24), '#fff', small ? 11 : 15); }
  const [mx, my] = l.mark ?? [to[0], Math.max(small ? 30 : 60, top - 8)]; words(g, l.damage, mx, my - k * 6, PALE, small ? 18 : 28); g.globalAlpha = 1;
}
