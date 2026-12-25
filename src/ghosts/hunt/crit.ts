/**
 * What a natural 20 looks like: every kind of weapon has a finishing move of its own, in the colours of its tier, and
 * the monster feels it. Only drawing; the damage is the same for all. Times are seconds since the die came to rest.
 */
import { ell, INKLINE, type Ctx, type P } from './brush';
import type { ArmKey } from './classes';

/** How long a move takes when there is time for it; in a short turn it goes faster. */
export const CRIT = 1.4;
/** `y` is the ground under the monster, `tall` its height, `from` the weapon. `tint` are the tier's two colours. */
export type Blow = { k: number; x: number; y: number; tall: number; from: P; w: number; h: number; tint: [string, string]; small: boolean; calm: boolean };
/** How the monster is drawn meanwhile: stretched, moved, cut in two (how far apart), or lit up. */
export type Pain = { wide: number; tall: number; dx: number; dy: number; split: number; lit: boolean };
/** `hit` is the moment it lands, `shake` how hard the field trembles then. */
export type Move = { name: string; hit: number; shake: number; pain: (k: number) => Partial<Pain>; draw: (g: Ctx, b: Blow) => void };

const clamp = (n: number): number => Math.max(0, Math.min(1, n)), ease = (n: number): number => { const p = clamp(n); return p * p * (3 - 2 * p); };
/** A number that looks random and is the same every time. */
const some = (n: number): number => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); };
const spring = (k: number, much: number): number => (k < 0 ? 0 : much * Math.exp(-6 * k) * Math.cos(k * 18));
const dot = (g: Ctx, x: number, y: number, s: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), Math.round(s), Math.round(s)); };
const bar = (g: Ctx, a: P, b: P, w: (q: number) => number, c: string): void => { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)); for (let i = 0; i <= n; i++) { const q = i / n, s = w(q); if (s >= 1) dot(g, a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, s, c); } };
const faded = (g: Ctx, a: number, fn: () => void): void => { if (a <= 0) return; g.globalAlpha = Math.min(1, a); fn(); g.globalAlpha = 1; };
/** Bits that fly off and fall. */
const bits = (g: Ctx, k: number, x: number, y: number, n: number, far: number, cs: string[], size: number, floor: number): void => { if (k < 0 || k > 0.8) return; faded(g, (0.8 - k) * 3, () => { for (let i = 0; i < n; i++) { const vx = (some(i) - 0.5) * 2 * far, up = far * (0.5 + some(i + 50)); dot(g, x + vx * k * 1.6, Math.min(floor, y - up * k * 2 + far * 3.4 * k * k), size * (0.6 + some(i + 9) * 0.8), cs[i % cs.length]!); } }); };
/** A ring that runs along the ground, or stands when `flat` is 1. */
const ring = (g: Ctx, x: number, y: number, r: number, flat: number, size: number, c: string, n = 40): void => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; dot(g, x + Math.cos(a) * r, y + Math.sin(a) * r * flat, size, c); } };
const bolt = (g: Ctx, x: number, top: number, end: number, seed: number, w: number, [a, b]: [string, string]): void => {
  const pts: P[] = Array.from({ length: 9 }, (_, i): P => [x + (i === 8 ? 0 : (some(seed + i) - 0.5) * w * 4.4), top + ((end - top) * i) / 8]);
  for (const [s, c] of [[w * 1.9, b], [w * 1.2, a], [w * 0.5, '#fff']] as [number, string][]) for (let i = 1; i < pts.length; i++) bar(g, pts[i - 1]!, pts[i]!, () => s, c);
};
/** The outline of a star with five points. */
const star = (g: Ctx, x: number, y: number, r: number, turn: number, size: number, c: string): void => { const p = (i: number): P => { const a = turn + (i * Math.PI) / 5 - Math.PI / 2, d = i % 2 ? r * 0.42 : r; return [x + Math.cos(a) * d, y + Math.sin(a) * d]; }; for (let i = 0; i < 10; i++) bar(g, p(i), p(i + 1), () => size, c); };

export const CRITS: Record<ArmKey, Move> = {
  sword: { name: 'Blade Dance', hit: 0.46, shake: 5,
    pain: (k) => ({ dx: k < 0.46 ? Math.sin(k * 100) * 4 : spring(k - 0.46, 16), wide: 1 + spring(k - 0.46, 0.14), lit: k > 0.46 && k < 0.53 }),
    draw: (g, { k, x, y, tall, tint: [a, b], h }) => { // Six cuts, one after the other, that all break open together
      const mid = y - tall * 0.48, long = tall * 0.92;
      [0.5, -0.62, 0.06, 1.2, -1.1, 0.8].forEach((lean, i) => {
        const at = k - i * 0.07, grown = clamp(at / 0.07); if (at < 0) return; const cx = x + (some(i) - 0.5) * tall * 0.24, cy = mid + (some(i + 7) - 0.5) * tall * 0.26, d: P = [Math.cos(lean) * long, Math.sin(lean) * long * 0.8], s = i % 2 ? -1 : 1, tip: P = [cx - d[0] * s, cy - d[1] * s], end: P = [tip[0] + d[0] * 2 * s * grown, tip[1] + d[1] * 2 * s * grown], open = k > 0.46 ? 1 + (k - 0.46) * 5 : 1;
        faded(g, k < 0.46 ? 1 : 1 - (k - 0.46) / 0.3, () => { bar(g, tip, end, (q) => Math.sin(q * Math.PI) * 9 * open, i % 2 ? a : b); bar(g, tip, end, (q) => Math.sin(q * Math.PI) * 5 * open, '#fff'); });
      });
      bits(g, k - 0.46, x, mid, 26, tall * 0.9, ['#fff', a, b], 5, h);
    } },
  axe: { name: 'Split in Two', hit: 0.2, shake: 9,
    pain: (k) => ({ split: k < 0.2 ? 0 : k < 0.75 ? 17 * ease((k - 0.2) / 0.1) : 17 * (1 - ease((k - 0.75) / 0.22)), tall: 1 + spring(k - 0.97, 0.12) }),
    draw: (g, { k, x, y, tall, tint: [a, b], h, small }) => { // One great blade from above; the halves fall apart and close again
      const q = clamp(k / 0.2), r = tall * 0.95, cx = x - tall * 0.42, cy = y - tall * 0.42;
      if (k < 0.5) faded(g, (0.5 - k) * 4, () => { for (let i = 0; i <= 70 * q; i++) { const p = i / 70, at = -2.1 + p * 2.7, wide = Math.sin(p * Math.PI) * tall * 0.2 + 3; for (let j = 0; j < wide; j += 4) dot(g, cx + Math.cos(at) * (r - j), cy + Math.sin(at) * (r - j), 5, j < 5 ? '#fff' : j < wide * 0.55 ? a : b); } });
      if (k > 0.18 && k < 0.8) faded(g, (0.8 - k) * 4, () => { bar(g, [x, y - tall * 1.15], [x, y + 4], (p) => Math.sin(p * Math.PI) * 9, a); bar(g, [x, y - tall * 1.15], [x, y + 4], (p) => Math.sin(p * Math.PI) * 4, '#fff'); });
      if (k > 0.2) faded(g, (CRIT - k) * 3, () => { for (const side of [-1, 1]) { let p: P = [x, y + 2]; const far = ease((k - 0.2) / 0.16); for (let i = 1; i <= 7; i++) { const n: P = [x + side * i * tall * 0.13 * far, y + 2 + (i % 2 ? 7 : -4) * (small ? 0.4 : 1)]; bar(g, p, n, () => 7 - i * 0.7, INKLINE); bar(g, p, n, () => 3.4 - i * 0.4, a); p = n; } } });
      bits(g, k - 0.2, x, y, 22, tall * 0.7, ['#a9825c', '#6a4f38', a], 6, h);
    } },
  hammer: { name: 'Earthshaker', hit: 0.24, shake: 15,
    pain: (k) => (k < 0.24 ? {} : k < 0.6 ? { tall: 0.3, wide: 1.45 } : { tall: 1 - 0.7 * Math.exp(-9 * (k - 0.6)) * Math.cos((k - 0.6) * 15), wide: 1 + 0.45 * Math.exp(-9 * (k - 0.6)) * Math.cos((k - 0.6) * 15) }),
    draw: (g, { k, x, y, tall, tint: [a, b], h, small }) => { // A hammer as big as a house flattens it
      const half = tall * 0.44, deep = tall * 0.36, land = y - tall * 0.3, base = k < 0.24 ? -10 + (land + 10) * (k / 0.24) ** 2 : land - (k > 0.6 ? (k - 0.6) * tall * 1.6 : 0);
      if (k < 0.24) for (let i = -2; i < 3; i++) faded(g, 0.6, () => { g.fillStyle = i % 2 ? a : '#fff'; g.fillRect(Math.round(x + i * half * 0.42), 0, 3, Math.max(0, Math.round(base - deep))); });
      faded(g, k < 0.6 ? 0.94 : (0.86 - k) * 3.6, () => {
        const box = (l: number, t: number, w: number, d: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(l), Math.round(t), Math.round(w), Math.round(d)); };
        box(x - tall * 0.06 - 3, base - deep - tall, tall * 0.12 + 6, tall + 4, INKLINE); box(x - tall * 0.06, base - deep - tall, tall * 0.12, tall + 4, '#8a5a30'); box(x - tall * 0.06, base - deep - tall, tall * 0.04, tall + 4, '#b98250');
        box(x - half - 3, base - deep - 3, half * 2 + 6, deep + 6, INKLINE); box(x - half, base - deep, half * 2, deep, a); box(x - half, base - deep, half * 2, deep * 0.24, '#fff'); box(x - half, base - deep * 0.3, half * 2, deep * 0.3, b); for (const s of [-1, 1]) box(x + s * half * 0.72 - tall * 0.04, base - deep, tall * 0.08, deep, INKLINE);
      });
      const q = k - 0.24; if (q < 0) return;
      if (q < 0.6) for (let i = 0; i < 3; i++) faded(g, 1 - q / 0.6, () => ring(g, x, y, (tall * (0.4 + q * 3.2)) / (1 + i * 0.35), 0.2, 6, [a, '#fff', b][i]!, 52));
      faded(g, (CRIT - k) * 3, () => { for (let i = 0; i < 7; i++) { const s = (i - 3) * tall * 0.27, up = tall * (0.34 - Math.abs(i - 3) * 0.06) * ease(q / 0.09) * (small ? 0.6 : 1); if (i !== 3) bar(g, [x + s, y + 4], [x + s * 1.12, y + 4 - up], (p) => 15 * (1 - p), INKLINE); if (i !== 3) bar(g, [x + s, y + 4], [x + s * 1.1, y + 6 - up], (p) => 10 * (1 - p), i % 2 ? '#a9825c' : '#8a6a4c'); } });
      bits(g, q, x, y, 30, tall, ['#a9825c', '#6a4f38', '#d5cfc4'], 8, h);
    } },
  short: { name: 'Arrow Rain', hit: 0.5, shake: 4,
    pain: (k) => ({ dx: k > 0.14 && k < 0.85 ? Math.sin(k * 75) * 3 : 0, tall: k > 0.14 && k < 0.85 ? 0.95 + Math.sin(k * 60) * 0.03 : 1 }),
    draw: (g, { k, x, y, tall, tint: [a, b], h }) => { // The sky is full of arrows, and they stay where they land
      for (let i = 0; i < 20; i++) {
        const t = k - i * 0.03, onIt = i % 4 !== 3, to: P = [x + (some(i) - 0.5) * tall * (onIt ? 0.66 : 1.9), onIt ? y - tall * (0.12 + some(i + 30) * 0.66) : y + 4 + some(i) * 8], q = clamp(t / 0.15); if (t < 0) continue;
        const long = tall * 0.31, d: P = [0.42, 0.91], away = (1 - q) * (to[1] + 40), p: P = [to[0] - (d[0] * away) / d[1], to[1] - away], tail: P = [p[0] - d[0] * long, p[1] - d[1] * long];
        faded(g, (1.3 - k) * 4, () => {
          if (q < 1) bar(g, [tail[0] - d[0] * long, tail[1] - d[1] * long], tail, (n) => n * 4, a);
          bar(g, tail, p, () => 6, INKLINE); bar(g, tail, p, () => 3, '#d9b98a'); bar(g, tail, [tail[0] + d[0] * long * 0.3, tail[1] + d[1] * long * 0.3], () => 6, i % 2 ? a : b); dot(g, p[0], p[1], q < 1 ? 7 : 4, '#fff');
        });
        if (q === 1) bits(g, t - 0.15, to[0], to[1], 4, tall * 0.3, ['#fff', a], 4, h);
      }
    } },
  long: { name: 'Piercing Light', hit: 0.1, shake: 6,
    pain: (k) => ({ dx: k < 0.1 ? 0 : 26 * Math.exp(-4 * (k - 0.1)), wide: 1 + spring(k - 0.1, 0.2), lit: k > 0.1 && k < 0.17 }),
    draw: (g, { k, x, y, tall, from, w, tint: [a, b], h }) => { // One arrow goes in at the front and out at the back
      const mid = y - tall * 0.48, out: P = [w + 40, mid + ((mid - from[1]) / Math.max(1, x - from[0])) * (w + 40 - x)], q = clamp(k / 0.16), tip: P = [from[0] + (out[0] - from[0]) * q, from[1] + (out[1] - from[1]) * q], thin = k < 0.2 ? 1 : clamp(1 - (k - 0.2) / 0.75);
      for (const [s, c] of [[17, b], [10, a], [4, '#fff']] as [number, string][]) faded(g, thin * 1.4, () => bar(g, from, tip, (p) => s * thin * (0.35 + 0.65 * p), c));
      if (q < 1) { for (const s of [-1, 1]) bar(g, [tip[0] - 30, tip[1] + s * 17], tip, (p) => 4 + p * 8, '#fff'); }
      [-0.5, 0, 0.62].forEach((s, i) => { const t = k - 0.08 - i * 0.05; if (t > 0 && t < 0.6) faded(g, 1 - t / 0.6, () => { const r = tall * (0.12 + t * 1.1); for (let n = 0; n < 34; n++) { const v = (n / 34) * Math.PI * 2; dot(g, x + s * tall + Math.cos(v) * r * 0.32, mid + Math.sin(v) * r, 5, i === 1 ? '#fff' : a); } }); });
      if (k > 0.1) faded(g, (0.9 - k) * 3, () => { ell(g, x, mid, tall * 0.1, tall * 0.13, a); ell(g, x, mid, tall * 0.06, tall * 0.085, '#fff'); });
      const t = k - 0.1; if (t > 0 && t < 0.5) faded(g, 1 - t / 0.5, () => { for (let i = 0; i < 20; i++) dot(g, x + tall * 0.2 + some(i) * t * tall * 3.4, mid + (some(i + 20) - 0.5) * tall * (0.2 + t * 1.6), 5, i % 2 ? a : '#fff'); }); bits(g, t, x, mid, 10, tall * 0.5, [a, b], 4, h);
    } },
  cross: { name: 'Powder Bolt', hit: 0.4, shake: 12,
    pain: (k) => { const t = k - 0.4; return t < 0 ? { dx: Math.sin(k * 110) * 5 * k } : t < 0.46 ? { dy: -Math.sin((t / 0.46) * Math.PI) * 52, wide: 0.92, tall: 1.06, lit: t < 0.07 } : { wide: 1 + spring(t - 0.46, 0.28), tall: 1 - spring(t - 0.46, 0.28) }; },
    draw: (g, { k, x, y, tall, tint: [a, b], h }) => { // The bolt sticks, its fuse burns down, and then it goes off
      const mid = y - tall * 0.45;
      if (k < 0.4) {
        bar(g, [x - tall * 0.42, mid + 5], [x - 4, mid], () => 9, INKLINE); bar(g, [x - tall * 0.42, mid + 5], [x - 4, mid], () => 5, a); const fuse = 1 - k / 0.4, end: P = [x - tall * 0.42 - fuse * tall * 0.2, mid + 5 - Math.sin(fuse * 3) * tall * 0.12];
        bar(g, [x - tall * 0.42, mid + 5], end, () => 3, '#d9b98a'); for (let i = 0; i < 6; i++) dot(g, end[0] + (some(i + Math.floor(k * 40)) - 0.5) * 22, end[1] + (some(i + 20 + Math.floor(k * 40)) - 0.5) * 22, 4, i % 2 ? '#ffd36b' : '#fff');
        if (Math.floor(k * k * 60) % 2) { ell(g, x - 2, mid, 10, 10, '#ff5a4a'); ell(g, x - 2, mid, 5, 5, '#fff'); } return;
      }
      const t = k - 0.4, r = tall * 0.68 * (1 - Math.exp(-14 * t));
      if (t < 0.55) faded(g, (0.55 - t) * 4, () => { for (let i = 0; i < 9; i++) { const v = (i / 9) * Math.PI * 2 + 0.3, d = r * 0.62; ell(g, x + Math.cos(v) * d, mid + Math.sin(v) * d * 0.85, r * 0.42, r * 0.4, i % 2 ? '#e0563f' : b); } ell(g, x, mid, r * 0.86, r * 0.8, '#ff9a3c'); ell(g, x, mid, r * 0.62, r * 0.56, '#ffd36b'); if (t < 0.22) ell(g, x, mid, r * 0.42, r * 0.38, '#fff'); });
      if (t > 0.12) faded(g, (CRIT - k) * 1.7, () => { for (let i = 0; i < 8; i++) { const v = (i / 8) * Math.PI * 2, s = tall * (0.1 + some(i) * 0.09) * (1 + t * 0.5); ell(g, x + Math.cos(v) * r * (0.75 + t * 0.35), mid + Math.sin(v) * r * 0.66 - t * tall * 0.42, s, s * 0.85, i % 2 ? '#4a4566' : '#6b6585'); } });
      if (t < 0.4) faded(g, 1 - t / 0.4, () => ring(g, x, y, tall * (0.4 + t * 3), 0.2, 6, '#ffd36b', 46)); bits(g, t, x, mid, 28, tall * 1.1, ['#ffd36b', '#ff9a3c', a, '#fff'], 6, h);
    } },
  wand: { name: 'Falling Stars', hit: 0.52, shake: 5,
    pain: (k) => ({ dy: k < 0.52 ? -20 * ease(k / 0.3) : -20 * (1 - ease((k - 0.52) / 0.16)), dx: k < 0.52 ? Math.sin(k * 30) * 4 : 0, tall: 1 - spring(k - 0.64, 0.2), wide: 1 + spring(k - 0.64, 0.2) }),
    draw: (g, { k, x, y, tall, tint: [a, b], h }) => { // A circle lifts it up, and five stars come down on it
      const show = clamp(k / 0.14), r = tall * 0.7 * ease(k / 0.2), mid = y - tall * 0.5;
      faded(g, Math.min(show, (1.1 - k) * 4), () => { ring(g, x, y, r, 0.24, 5, a, 60); ring(g, x, y, r * 0.8, 0.24, 3, '#fff', 44); const p = (i: number): P => { const v = k * 1.6 + (i * 4 * Math.PI) / 5; return [x + Math.cos(v) * r * 0.8, y + Math.sin(v) * r * 0.8 * 0.24]; }; for (let i = 0; i < 5; i++) bar(g, p(i), p(i + 1), () => 3, b); for (let i = 0; i < 12; i++) { const up = (k * 1.5 + some(i)) % 1; dot(g, x + (some(i + 5) - 0.5) * r * 1.8, y - up * tall * 0.9, 4 * (1 - up) + 1, i % 2 ? a : '#fff'); } });
      for (let i = 0; i < 5; i++) {
        const t = k - 0.12 - i * 0.09, q = clamp(t / 0.24), end: P = [x + (i - 2) * tall * 0.17, mid + (some(i) - 0.5) * tall * 0.36]; if (t < 0) continue; const at = (n: number): P => [end[0] - (1 - n) * tall * 1.1, end[1] - (1 - n) * tall * 1.5];
        if (q < 1) { const p = at(q); for (let n = 1; n < 9; n++) faded(g, 1 - n / 9, () => { const c = at(Math.max(0, q - n * 0.05)); dot(g, c[0], c[1], 9 - n * 0.7, n % 2 ? a : b); }); star(g, p[0], p[1], tall * 0.1, k * 12, 4, '#fff'); ell(g, p[0], p[1], tall * 0.04, tall * 0.04, '#fff3a0'); }
        else if (t < 0.7) faded(g, 1 - (t - 0.24) / 0.46, () => { star(g, end[0], end[1], tall * (0.1 + (t - 0.24) * 1.5), i, 4, i % 2 ? a : '#fff3a0'); });
      }
      bits(g, k - 0.52, x, mid, 24, tall * 0.8, ['#fff3a0', '#fff', a, b], 5, h);
    } },
  staff: { name: 'Thunderstorm', hit: 0.42, shake: 11,
    pain: (k) => ({ dx: k > 0.42 && k < 0.95 ? Math.sin(k * 130) * 5 : 0, lit: k > 0.42 && k < 0.8 && Math.floor(k * 26) % 2 === 0, tall: k > 0.42 && k < 0.95 ? 1.05 : 1 }),
    draw: (g, { k, x, y, tall, w, h, tint, small }) => { // Lightning walks up to it from both sides, and then strikes it
      faded(g, Math.min(k * 8, (CRIT - k) * 3), () => { for (let i = 0; i < 15; i++) ell(g, x + (i - 7) * tall * 0.24 + Math.sin(k * 4 + i) * 6, (small ? -2 : 6) + (i % 3) * 5, tall * 0.2, tall * 0.1, i % 2 ? '#3a3558' : '#575180'); });
      ([[-0.95, 0], [1.05, 0.1], [-0.6, 0.2], [0.62, 0.29]] as P[]).forEach(([s, start], i) => { const t = k - start; if (t < 0 || t > 0.2) return; faded(g, 1 - t / 0.24, () => { bolt(g, Math.min(w - 8, x + s * tall), small ? 6 : 18, y + 2, i * 20 + Math.floor(t * 24), small ? 3 : 5, tint); ell(g, Math.min(w - 8, x + s * tall), y + 2, tall * 0.14, 5, '#fff'); }); });
      const t = k - 0.42; if (t < 0) return;
      if (t < 0.42) faded(g, 1.5 - t * 3.4, () => { const n = Math.floor(t * 22); bolt(g, x, small ? 4 : 14, y, 90 + n * 11, small ? 6 : 12, tint); for (const s of [-1, 1]) bolt(g, x + s * tall * 0.3, y - tall * 0.8, y - tall * 0.1, 200 + s * 9 + n * 7, small ? 2 : 3, tint); });
      if (t < 0.55) faded(g, 1 - t / 0.55, () => { ring(g, x, y, tall * (0.3 + t * 2.4), 0.2, 6, tint[0], 48); ring(g, x, y, tall * (0.2 + t * 1.6), 0.2, 4, '#fff', 40); });
      if (t > 0.25) faded(g, (CRIT - k) * 2, () => { for (let i = 0; i < 6; i++) { const u = (t - 0.25) * (0.6 + some(i) * 0.5); ell(g, x + (some(i) - 0.5) * tall * 0.6 + Math.sin(k * 6 + i) * 4, y - tall * 0.85 - u * tall * 0.5, tall * 0.06 * (1 + u), tall * 0.05 * (1 + u), '#6b6585'); } }); bits(g, t, x, y - tall * 0.5, 22, tall * 0.9, ['#fff', ...tint], 5, h);
    } },
  sphere: { name: 'Collapse', hit: 0.56, shake: 10,
    pain: (k) => { if (k < 0.56) { const q = ease(k / 0.56); return { wide: 1 - 0.62 * q, tall: 1 - 0.5 * q, dy: -52 * q, dx: Math.sin(k * 60) * 5 * q }; } const t = k - 0.56, back = ease(t / 0.2); return { wide: 0.38 + 0.62 * back + spring(t - 0.12, 0.22), tall: 0.5 + 0.5 * back - spring(t - 0.12, 0.16), dy: -52 * (1 - back) }; },
    draw: (g, { k, x, y, tall, tint: [a, b], h }) => { // A hole pulls everything in, the monster too, and bursts
      const mid = y - tall * 0.6;
      if (k < 0.56) {
        const q = ease(k / 0.56), r = tall * 0.3 * q;
        for (let i = 0; i < 54; i++) { const p = (k * 2 + some(i)) % 1, d = tall * 1.25 * (1 - p) + r, v = some(i + 60) * Math.PI * 2 + p * 4.4; faded(g, Math.min(1, p * 3) * clamp(k * 8), () => { dot(g, x + Math.cos(v) * d, mid + Math.sin(v) * d * 0.7, 3 + p * 3, [a, '#fff', b][i % 3]!); dot(g, x + Math.cos(v - 0.09) * (d + 7), mid + Math.sin(v - 0.09) * (d + 7) * 0.7, 3, b); }); }
        ell(g, x, mid, r + 5, r + 5, a); ell(g, x, mid, r + 2, r + 2, '#fff'); ell(g, x, mid, r, r, '#150f26'); for (let i = 0; i < 40; i++) { const v = (i / 40) * Math.PI * 2 + k * 14; if (Math.sin(v) > -0.2) dot(g, x + Math.cos(v) * r * 1.8, mid + Math.sin(v) * r * 0.45, 4, i % 2 ? a : '#fff'); } return;
      }
      const t = k - 0.56;
      if (t < 0.6) faded(g, 1 - t / 0.6, () => { for (let i = 0; i < 3; i++) ring(g, x, mid, tall * (0.1 + t * (2.6 - i * 0.6)), 0.8, 8 - i * 2, [a, '#fff', b][i]!, 64); const long = tall * 1.3 * ease(t / 0.1), thick = 12 * (1 - t / 0.6); for (const d of [[1, 0], [0, 0.7]] as P[]) bar(g, [x - d[0] * long, mid - d[1] * long], [x + d[0] * long, mid + d[1] * long], (p) => Math.sin(p * Math.PI) * thick, '#fff'); });
      if (t < 0.16) ell(g, x, mid, tall * 0.4 * (1 - t / 0.16), tall * 0.4 * (1 - t / 0.16), '#fff'); bits(g, t, x, mid, 30, tall * 1.1, ['#fff', a, b], 5, h);
    } },
};
/** How the monster looks at a moment of the move, all filled in. */
export const painOf = (arm: ArmKey, k: number, calm: boolean): Pain => { const p = { wide: 1, tall: 1, dx: 0, dy: 0, split: 0, lit: false, ...CRITS[arm].pain(k) }; return calm ? { ...p, dx: 0, lit: false } : p; };
/** How dark it gets round about. */
export const dusk = (k: number): number => 0.42 * clamp(k / 0.1) * clamp((CRIT - k) / 0.3);
