/**
 * How the monster strikes back, the same way for every one of them for now: it crouches, leaps, and comes down so hard
 * that a wave runs through the ground and lifts every ghost it passes. Also the stone of a ghost that is down.
 */
import { ell, INKLINE, type Ctx } from './brush';

/** Seconds: the leap, the landing, how long the wave runs, and the end. */
export const LEAP = 0.55, SLAM = 0.95, WAVE = 0.7, SLAMMED = 2;
/** The monster's width, height and lift while it strikes. */
export function slam(t: number, tall: number): [number, number, number] {
  if (t < LEAP) { const p = t / LEAP; return [1 + 0.14 * p, 1 - 0.18 * p, 0]; }
  if (t < SLAM) { const p = (t - LEAP) / (SLAM - LEAP); return [0.94, 1.08, -Math.sin(p * Math.PI) * tall * 0.45]; }
  const p = Math.min(1, (t - SLAM) / 0.4); return [1 + 0.22 * (1 - p), 1 - 0.26 * (1 - p), 0];
}
/** When the wave, from the monster at `from`, reaches a ghost at x. */
export const reaches = (x: number, from: number): number => SLAM + WAVE * Math.max(0, Math.min(1, (from - x) / from));
/** How high a ghost is thrown that was reached `t` seconds ago. */
export const thrown = (t: number): number => (t < 0 || t > 0.45 ? 0 : Math.sin((t / 0.45) * Math.PI) * 22);

/** The wave in the ground: clods that fly up where it runs, from the monster to the left edge. */
export function drawWave(g: Ctx, t: number, from: number, feet: number, top: number, low: number, clod: string, small: boolean): void {
  const rect = (x: number, y: number, w: number, h: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }, size = small ? 3 : 5;
  if (t < SLAM) { const p = t < LEAP ? 1 : 1.6; for (let k = 0; k < 10; k++) rect(from - 50 + k * 11, feet + 4 + (k % 2) * 3, 5 * p, 2, 'rgba(255,90,74,.55)'); return; } // It shows where it will come down
  const p = (t - SLAM) / WAVE, x = from * (1 - p);
  if (p <= 1.25) for (let row = 0; row < 3; row++) for (let k = 0; k < 9; k++) {
    const late = k / 9, h = Math.sin(Math.min(1, late + 0.12) * Math.PI) * (small ? 16 : 30) * (1 - row * 0.12), y = top + ((low - top) * row) / 2 + 6;
    const a = x + k * (small ? 6 : 9) + row * 7; if (a > from + 30 || a < -20) continue;
    rect(a - 1, y - h - 1, size + 2, size + h * 0.5 + 2, INKLINE); rect(a, y - h, size, size + h * 0.5, k % 3 ? clod : '#fff3dc');
  }
  if (t < SLAM + 0.45) { const q = (t - SLAM) / 0.45; g.globalAlpha = 1 - q; for (let k = 0; k < 22; k++) { const a = (k * Math.PI) / 11; rect(from + Math.cos(a) * (30 + q * 70), feet - 4 + Math.sin(a) * (7 + q * 14), size, size - 1, '#fff3dc'); } g.globalAlpha = 1; }
}
/** The stone where a ghost went down, in its colour, and a wisp of it that waits above. `near` runs to 1 when it comes back. */
export function stone(g: Ctx, x: number, y: number, colour: string, clock: number, near: number): void {
  const rect = (a: number, b: number, w: number, h: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(x + a), Math.round(y + b), w, h); };
  ell(g, x, y, 22, 5, 'rgba(0,0,0,.3)');
  rect(-15, -30, 30, 30, INKLINE); rect(-11, -34, 22, 6, INKLINE); rect(-13, -29, 26, 28, '#8f9ab0'); rect(-9, -32, 18, 4, '#8f9ab0'); rect(-13, -29, 4, 28, '#b9c3d6'); rect(9, -29, 4, 28, '#727d95'); rect(-9, -32, 14, 2, '#dfe6f5');
  rect(-1, -25, 3, 13, '#59627a'); rect(-5, -21, 11, 3, '#59627a'); rect(-19, -5, 38, 6, INKLINE); rect(-17, -4, 34, 4, '#5fa04e'); for (const a of [-14, -5, 6, 12]) rect(a, -7, 2, 4, '#7cc465'); rect(13, -9, 4, 4, colour);
  const up = -50 - Math.sin(clock * 2 + x) * 3; g.globalAlpha = 0.5 + 0.4 * near; ell(g, x, y + up, 7, 7, colour); rect(-7, up, 15, 7, colour); rect(-7, up + 7, 3, 2, colour); rect(-1, up + 7, 3, 2, colour); rect(5, up + 7, 3, 2, colour); g.globalAlpha = 0.9; rect(-4, up - 1, 2, 3, INKLINE); rect(3, up - 1, 2, 3, INKLINE); g.globalAlpha = 1;
}
/** The light a ghost comes back in, `t` seconds after. */
export function light(g: Ctx, x: number, y: number, t: number): void {
  if (t > 1) return; for (let k = 0; k < 5; k++) { g.fillStyle = `rgba(255,243,196,${(0.32 * (1 - t)).toFixed(2)})`; const w = 46 - k * 8; g.fillRect(Math.round(x - w / 2), 0, w, Math.round(y)); }
  for (let k = 0; k < 14; k++) { g.fillStyle = k % 2 ? '#ffd36b' : '#fff'; g.globalAlpha = 1 - t; g.fillRect(Math.round(x - 26 + ((k * 17) % 52)), Math.round(y - ((k * 23) % 40) - t * 60), 3, 3); } g.globalAlpha = 1;
}
