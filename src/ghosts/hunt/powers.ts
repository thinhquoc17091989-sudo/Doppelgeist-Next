/** What a class does besides hitting, as it is seen: a lucky number, a healing, a cheer, a free punch, a smite. Only drawing. */
import { fistAt, heartAt, tune } from './arms-new';
import type { Ctx, P } from './brush';
import type { Power } from './classes';
import { bar, burst, clamp, dot, ease, faded, range, ring, some } from './stuff';

/** How long one is shown, in seconds. */
export const POWER_LASTS = 1.2;
/** `from` and `to` are the feet of the ghosts, `at` the middle of the monster and `size` the pixels to its dots. */
export function drawPower(g: Ctx, what: Power, t: number, from: P, to: P, at: P, size: number): void {
  if (t < 0 || t > POWER_LASTS) return; const u = size / 3, [x, y] = at;
  if (what === 'heal' || what === 'cheer') { // Something flies to a ghost, and sparks rise round it
    const c = what === 'heal' ? '#6ee08a' : '#ffd36b', q = clamp(t / 0.3), s: P = what === 'heal' ? [x - 30, y] : [from[0], from[1] - 74], e: P = [to[0], to[1] - 40];
    if (q < 1) { const px = s[0] + (e[0] - s[0]) * ease(q), py = s[1] + (e[1] - s[1]) * ease(q) - Math.sin(q * Math.PI) * 50; if (what === 'heal') heartAt(g, px, py, 3, c); else tune(g, px, py, 1.8, c, false); } else faded(g, (POWER_LASTS - t) * 2.5, () => { for (const i of range(10)) dot(g, to[0] + (some(i) - 0.5) * 50, to[1] - 4 - ((t * 1.2 + some(i + 4)) % 1) * 60, 4, i % 3 ? c : '#fff'); });
  }
  if (what === 'again') { const q = clamp(t / 0.16), px = x - 26 * u - 124 * u * (1 - q); if (t < 0.32) faded(g, 1 - clamp((t - 0.2) / 0.12), () => fistAt(g, px, y + 6, 13 * u, ['#ffe9a0', '#ee8a2e'])); burst(g, [x - 22 * u, y + 6], t - 0.16, ['#fff', '#ffd36b'], 9, 30 * u); }
  if (what === 'smite' && t < 0.6) faded(g, 1 - t / 0.6, () => { bar(g, [x, y - (60 + t * 30) * u], [x, y + (50 + t * 10) * u], (p) => Math.sin(p * Math.PI) * 9 + 1, '#ffd36b'); bar(g, [x - (40 + t * 26) * u, y - 6], [x + (40 + t * 26) * u, y - 6], (p) => Math.sin(p * Math.PI) * 9 + 1, '#ffd36b'); bar(g, [x, y - 50 * u], [x, y + 40 * u], (p) => Math.sin(p * Math.PI) * 4, '#fff'); ring(g, x, y - 6, (20 + t * 90) * u, 1, 5, '#ffe9a0'); });
  if (what === 'luck' && t < 0.7) for (const i of range(8)) { const a = (i * Math.PI) / 4 + t, r = 20 + t * 34; faded(g, 1 - t / 0.7, () => dot(g, from[0] + Math.cos(a) * r, from[1] - 40 + Math.sin(a) * r, 5, i % 2 ? '#ffd36b' : '#fff')); }
}
