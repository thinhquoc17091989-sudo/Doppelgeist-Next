/** What the weapons, their attacks and their finishing moves are drawn with: the stuff of every tier, and marks on the field. */
import { INKLINE, type Brush, type Ctx, type P } from './brush';

export const clamp = (n: number): number => Math.max(0, Math.min(1, n)), ease = (n: number): number => { const p = clamp(n); return p * p * (3 - 2 * p); };
/** Runs through points in time: [seconds, value]. */
export const along = (t: number, ...k: [number, number][]): number => { if (t <= k[0]![0]) return k[0]![1]; for (let i = 1; i < k.length; i++) if (t <= k[i]![0]) return k[i - 1]![1] + (k[i]![1] - k[i - 1]![1]) * ease((t - k[i - 1]![0]) / (k[i]![0] - k[i - 1]![0])); return k.at(-1)![1]; };
/** A number that looks random and is the same every time. */
export const some = (n: number): number => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); };
export const spring = (k: number, much: number): number => (k < 0 ? 0 : much * Math.exp(-6 * k) * Math.cos(k * 18));
export const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/** The stuff each tier is made of: wood, steel, gold, ice, fire, souls. `s` are its sparks. */
export type Stuff = { m: string; d: string; l: string; g: string; h: string; k: string; s: [string, string] };
export const STUFF: Stuff[] = [
  { m: '#a9743a', d: '#75502c', l: '#dcae74', g: '#8f9ab0', h: '#6b4425', k: '#a57a4c', s: ['#e0b070', '#a9743a'] },
  { m: '#cfd8ea', d: '#97a3bd', l: '#ffffff', g: '#f2bb35', h: '#6b4425', k: '#b98f55', s: ['#bcd4ff', '#dfe6f5'] },
  { m: '#f2bb35', d: '#b8860f', l: '#fff3c4', g: '#3f6fc4', h: '#2f3f7a', k: '#6f8fe0', s: ['#ffd36b', '#ffb02e'] },
  { m: '#8fe0ff', d: '#3f9cc8', l: '#ffffff', g: '#6f5a9a', h: '#4f4480', k: '#a996d8', s: ['#bdf3ff', '#55b4dd'] },
  { m: '#ff7a2a', d: '#c2331a', l: '#ffe680', g: '#8f2430', h: '#4a1f22', k: '#a8503a', s: ['#ffb02e', '#ff5a2a'] },
  { m: '#c99bff', d: '#7a4fc0', l: '#ffffff', g: '#ece8f4', h: '#3a2f55', k: '#7a6aa8', s: ['#d9c4ff', '#8a5fd0'] }];
export const haft = (b: Brush, from: P, to: P, s: Stuff): void => { b.line(from, to, 2.3, INKLINE); b.line(from, to, 1.5, s.h); b.line([from[0] - 0.4, from[1]], [to[0] - 0.4, to[1]], 0.34, s.k); };
export const skull = (b: Brush, x: number, y: number, r: number): void => { b.ball(x, y, r, r, '#b9b2cc', '#ece8f4', '#fff'); for (const d of [-1, 1]) { b.box(x + d * r * 0.42 - r * 0.24, y - r * 0.1, r * 0.48, r * 0.5, INKLINE); b.box(x + d * r * 0.42 - 0.17, y, 0.34, 0.34, '#c99bff'); } b.box(x - r * 0.4, y + r * 0.7, r * 0.8, 0.34, INKLINE); };
export const flame = (b: Brush, x: number, y: number, h: number): void => { b.shape([[x - h * 0.34, y], [x - h * 0.3, y - h * 0.45], [x - h * 0.05, y - h * 0.6], [x + h * 0.1, y - h], [x + h * 0.36, y - h * 0.4], [x + h * 0.32, y]], '#ff5a2a'); b.poly([[x - h * 0.16, y], [x, y - h * 0.5], [x + h * 0.18, y]], '#ffe680'); };
export const gem = (b: Brush, x: number, y: number, r: number, c: string, l = '#fff'): void => { b.shape([[x, y - r * 1.5], [x + r, y], [x, y + r * 1.5], [x - r, y]], c); b.line([x - r * 0.3, y - r * 0.6], [x - r * 0.3, y + r * 0.2], 0.34, l); };
export const mirror = (f: (x: (n: number) => number, d: number) => void, at: number): void => { for (const d of [-1, 1]) f((n) => at + d * n, d); };
export const tint = (n: number): [string, string] => STUFF[n]!.s;

// ---- on the field ----
export const dot = (g: Ctx, x: number, y: number, s: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), Math.round(s), Math.round(s)); };
export const faded = (g: Ctx, a: number, fn: () => void): void => { if (a <= 0) return; const had = g.globalAlpha; g.globalAlpha = had * Math.min(1, a); fn(); g.globalAlpha = had; };
export const bar = (g: Ctx, a: P, b: P, w: (q: number) => number, c: string): void => { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)); for (let i = 0; i <= n; i++) { const q = i / n, s = w(q); if (s >= 1) dot(g, a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, s, c); } };
/** Bits that fly off and fall. */
export const bits = (g: Ctx, k: number, x: number, y: number, n: number, far: number, cs: string[], size: number, floor: number): void => { if (k < 0 || k > 0.8) return; faded(g, (0.8 - k) * 3, () => { for (let i = 0; i < n; i++) { const vx = (some(i) - 0.5) * 2 * far, up = far * (0.5 + some(i + 50)); dot(g, x + vx * k * 1.6, Math.min(floor, y - up * k * 2 + far * 3.4 * k * k), size * (0.6 + some(i + 9) * 0.8), cs[i % cs.length]!); } }); };
/** A ring that runs along the ground, or stands when `flat` is 1. */
export const ring = (g: Ctx, x: number, y: number, r: number, flat: number, size: number, c: string, n = 40): void => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; dot(g, x + Math.cos(a) * r, y + Math.sin(a) * r * flat, size, c); } };
export const burst = (g: Ctx, [x, y]: P, t: number, cs: string[], n: number, far: number, miss = false): void => { if (miss || t < 0 || t > 0.4) return; const q = t / 0.4; for (let k = 0; k < n; k++) { const a = (k * 2 * Math.PI) / n + 0.3, r = 8 + far * q * (k % 3 ? 1 : 0.6); dot(g, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, q < 0.5 ? 5 : 3, cs[k % cs.length]!); } };
export const cut = (g: Ctx, [x, y]: P, t: number, r: number, from: number, to: number, c: string): void => { if (t < 0 || t > 0.28) return; const q = clamp(t / 0.14), m = Math.max(34, Math.ceil((r * Math.abs(to - from)) / 3)); faded(g, t > 0.14 ? 1 - (t - 0.14) / 0.14 : 1, () => { for (let k = 0; k <= m * q; k++) { const p = k / m, a = from + (to - from) * p, w = Math.sin(p * Math.PI) * 9 + 2; for (let j = 0; j < w; j += 3) dot(g, x + Math.cos(a) * (r - j), y + Math.sin(a) * (r - j), 4, j < 4 ? '#fff' : c); } }); };
