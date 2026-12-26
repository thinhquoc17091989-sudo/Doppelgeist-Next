/**
 * The dangerous attack of each monster, from the first boss on: rarer and harder than its slam (wounds.ts says how
 * often and how hard). Every one winds up first, so it is seen coming, and hits each ghost when its own effect
 * reaches it. In the order of the pictures (foes.ts).
 */
import { ell, INKLINE, type Ctx, type P } from './brush';
import { NEWDANGERS } from './danger-new';

/** Seconds: how long it winds up, and when it is over. */
export const WIND = 1, SPENT = 2.8;
/** `k` seconds into it. The monster stands at x, y, `s` pixels to each of its dots; `to` are the feet of the ghosts. */
export type Scene = { k: number; x: number; y: number; s: number; to: P[]; w: number; h: number; small: boolean };
/** `at` is when it reaches a ghost: `far` is 0 beside the monster and 1 at the other edge. */
export type Danger = { /** A shade of its own over field and sky at `k`: its colour, and how much of it. */ veil?: (k: number) => [string, number]; name: string; /** Drawn for the big field only: the strip shrinks it. */ wide?: true; at: (far: number) => number; draw: (g: Ctx, o: Scene) => void };

const TAU = Math.PI * 2, clamp = (n: number): number => Math.max(0, Math.min(1, n)), noise = (n: number): number => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const box = (g: Ctx, x: number, y: number, w: number, h: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };
const dot = (g: Ctx, x: number, y: number, s: number, c: string): void => box(g, x - s / 2, y - s / 2, s, s, c);
const line = (g: Ctx, [ax, ay]: P, [bx, by]: P, w: number, c: string): void => { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / Math.max(2, w * 0.6))); for (let i = 0; i <= n; i++) dot(g, ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, w, c); };
const faint = (g: Ctx, a: number, draw: () => void): void => { if (a <= 0) return; g.globalAlpha = clamp(a); draw(); g.globalAlpha = 1; };
/** Sparks that gather at a point while it winds up. */
const gather = (g: Ctx, [x, y]: P, k: number, far: number, colours: string[]): void => { if (k >= WIND) return; for (let i = 0; i < 18; i++) { const a = (k * 1.4 + i / 18) % 1, t = i * 2.4 + k * 2; faint(g, a * 1.4, () => dot(g, x + Math.cos(t) * far * (1 - a), y + Math.sin(t) * far * 0.8 * (1 - a), 4, colours[i % colours.length]!)); } dot(g, x, y, 4 + 12 * (k / WIND) ** 2, colours[0]!); };
/** Pieces that burst away from a point, `t` seconds after. */
const burst = (g: Ctx, [x, y]: P, t: number, colours: string[], n = 14, far = 44, size = 5): void => { if (t < 0 || t > 0.5) return; const q = t / 0.5; faint(g, 1.3 - q, () => { for (let i = 0; i < n; i++) { const a = (i * TAU) / n + 0.3, r = 6 + far * q * (i % 3 ? 1 : 0.6); dot(g, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8 - 10 * q, size * (1 - q * 0.4), colours[i % colours.length]!); } }); };
/** A jagged line of light. */
const bolt = (g: Ctx, a: P, b: P, seed: number, w: number, c: string): void => { let was = a; const n = 7; for (let i = 1; i <= n; i++) { const q = i / n, off = i === n ? 0 : (noise(seed + i) - 0.5) * 34, to: P = [a[0] + (b[0] - a[0]) * q + off * 0.4, a[1] + (b[1] - a[1]) * q + off]; line(g, was, to, w, c); was = to; } };
/** A point on the monster, in its own dots from the middle of its feet. */
const on = (o: Scene, x: number, up: number): P => [o.x + x * o.s, o.y - up * o.s];
/** The middle of a ghost, and how big things are drawn. */
const mid = ([x, y]: P, o: Scene): P => [x, y - (o.small ? 18 : 28)], unit = (o: Scene): number => (o.small ? 0.6 : 1);
const farOf = (o: Scene, x: number): number => clamp((o.x - x) / o.x);
/** A breath: pieces that stream from the mouth over all ghosts and grow on their way. */
function breath(g: Ctx, o: Scene, from: P, colours: string[], thick: number): void {
  const q = o.k - WIND, u = unit(o); gather(g, from, o.k, 46 * u, colours); if (q < 0) return; const reach = clamp(q / 0.6), ends = clamp((q - 0.9) / 0.5), low = Math.max(from[1], o.y - 26 * u);
  for (let i = 0; i < 130; i++) { const a = (i / 130 + o.k * 1.9) % 1; if (a > reach || a < ends) continue; const r = (5 + a * thick) * u, y = from[1] + (low - from[1]) * Math.min(1, a * 2.2) + (noise(i) - 0.5) * r * 2; dot(g, from[0] - a * (from[0] + 20), y, (7 + a * 15) * u, colours[Math.min(colours.length - 1, Math.floor(a * colours.length + noise(i * 3) * 0.8))]!); }
}
/** The same thing under or over every ghost, `t` seconds after it was reached. */
const each = (o: Scene, at: (far: number) => number, draw: (p: P, t: number, i: number) => void): void => o.to.forEach((p, i) => draw(p, o.k - at(farOf(o, p[0])), i));
const sweep = (far: number): number => WIND + 0.1 + far * 0.55, apart = (far: number): number => WIND + 0.35 + far * 0.4, atOnce = (): number => WIND + 0.4;

export const DANGERS: Danger[] = [
  // Dust Slime
  { name: 'Acid Rain', at: apart, draw(g, o) {
    const u = unit(o), top = on(o, 0, 24); gather(g, top, o.k, 40 * u, ['#7cf0a0', '#c8ffb0']); if (o.k > 0.6 && o.k < WIND + 0.4) for (let i = 0; i < 12; i++) { const q = clamp((o.k - 0.6 - i * 0.03) / 0.4); if (q < 1) dot(g, top[0] - q * i * 24 * u, top[1] - q * o.h, 7 * u, '#7cf0a0'); }
    each(o, apart, (p, t) => { for (let i = 0; i < 9; i++) { const f = t + 0.32 - i * 0.05, x = p[0] - 24 * u + ((i * 19) % 48) * u; if (f < 0 || f > 0.36) continue; const y = p[1] - (1 - f / 0.36) * o.h * 0.8; box(g, x - 1, y - 13 * u, 7 * u, 15 * u, INKLINE); box(g, x, y - 12 * u, 5 * u, 13 * u, i % 2 ? '#7cf0a0' : '#c8ffb0'); } burst(g, mid(p, o), t, ['#7cf0a0', '#3fae6a', '#e8ffd0'], 14, 40 * u); if (t > 0) faint(g, 1.2 - t, () => ell(g, p[0], p[1], 30 * u * clamp(t * 5), 6 * u, '#5fdc86')); });
  } },
  // Gloom Bat
  { name: 'Night Swarm', at: sweep, draw(g, o) {
    const u = unit(o), q = o.k - WIND; for (let i = 0; i < 30; i++) { const late = noise(i) * 0.35, lane = noise(i * 7), up = Math.floor(o.k * 14 + i) % 2, start: P = on(o, (noise(i * 3) - 0.5) * 44, 14 + lane * 34); let [x, y] = start; if (q < 0) { x += Math.sin(o.k * 7 + i) * 8; y += Math.cos(o.k * 6 + i) * 6; if (o.k < late * 2) continue; } else { const f = (q - late * 0.5) / 0.75; if (f > 1.3) continue; const e = Math.max(0, f); x -= e * (o.x + 60); y += (o.y - (12 + lane * 52) * u - y) * Math.min(1, e * 2.5) + Math.sin(e * 16 + i) * 6; }
      const z = 3.6 * u; box(g, x - z * 1.5, y - z, z * 3, z * 2.6, INKLINE); box(g, x - z, y - z * 0.6, z * 2, z * 1.7, '#7a4fd0'); for (const m of [-1, 1]) { box(g, x + m * z * 2.6 - z * 1.4, y - z * (up ? 1.7 : 0.1), z * 2.8, z * 1.5, INKLINE); box(g, x + m * z * 2.6 - z * 0.9, y - z * (up ? 1.4 : -0.2), z * 2, z * 0.9, '#c08aff'); } box(g, x - z, y - z * 0.4, z * 0.7, z * 0.7, '#ff5a4a'); box(g, x + z * 0.3, y - z * 0.4, z * 0.7, z * 0.7, '#ff5a4a'); }
    each(o, sweep, (p, t) => burst(g, mid(p, o), t, ['#9a6be0', '#ff8a7a'], 9, 34 * u));
  } },
  // Sporecap
  { name: 'Spore Cloud', at: sweep, draw(g, o) {
    const u = unit(o), q = o.k - WIND, puff = ['#d8c24a', '#a9c04a', '#f0e28a']; if (q < 0) { gather(g, on(o, 0, 30), o.k, 54 * u, puff); return; }
    for (let i = 0; i < 34; i++) { const f = clamp((q - noise(i) * 0.3) / 0.8), x = o.x - f * (o.x + 10) * (0.35 + 0.65 * noise(i * 5)) - 10, y = o.y - (8 + noise(i * 9) * 56) * u - Math.sin(f * Math.PI) * 26 * u, r = (8 + f * 15) * u; if (f > 0) faint(g, 0.75 * (1 - clamp((q - 0.9) / 0.7)), () => { ell(g, x, y, r, r * 0.8, puff[i % 3]!); ell(g, x - r * 0.3, y - r * 0.3, r * 0.4, r * 0.3, '#fffbd0'); }); }
    for (let i = 0; i < 40; i++) faint(g, 1 - q / 1.6, () => dot(g, o.x - ((q * 260 + i * 61) % (o.x + 20)), o.y - ((i * 37) % 84) * u, 3, '#f7ffb0'));
  } },
  // Bone Rattler
  { name: 'Bone Storm', at: apart, draw(g, o) {
    const u = unit(o), bone = ([x, y]: P, a: number): void => { const c = Math.cos(a) * 11 * u, s = Math.sin(a) * 11 * u, l: P = [x - c, y - s], r: P = [x + c, y + s]; for (const [w, k] of [[8, INKLINE], [5, '#f1ecdc']] as const) { line(g, l, r, w * u, k); for (const e of [l, r]) for (const m of [-1, 1]) dot(g, e[0] - (s * m) / 2.6, e[1] + (c * m) / 2.6, (w + 1) * u, k); } };
    if (o.k < WIND) { for (let i = 0; i < 8; i++) { const a = o.k * 7 + (i * TAU) / 8, r = 34 + 22 * o.k; if (o.k * 8 > i) bone([o.x + Math.cos(a) * r * u, o.y - 24 * o.s + Math.sin(a) * r * 0.6 * u], a * 2); } return; }
    each(o, apart, (p, t, n) => { const m = mid(p, o); for (let i = 0; i < 4; i++) { const all = apart(farOf(o, p[0])) - WIND, f = (t + all - i * 0.08) / all; if (f < 0 || f > 1) continue; const a = on(o, 0, 26); bone([a[0] + (m[0] - a[0]) * f, a[1] + (m[1] - a[1]) * f - Math.sin(f * Math.PI) * (40 + i * 16) * u], f * 14 + i + n); } burst(g, m, t, ['#f1ecdc', '#c9c0a4'], 12, 42 * u, 6); });
  } },
  // Moss Golem
  { name: 'Rolling Boulder', at: sweep, draw(g, o) {
    const u = unit(o), q = o.k - WIND, r = 34 * u, up = clamp(o.k / 0.7), x = q < 0 ? o.x - 6 : o.x - ((q - 0.1) / 0.55) * o.x - r * 0.6, y = q < 0 ? o.y - 43 * o.s * up - r * 0.3 : Math.min(o.y - r * 0.7, o.y - 43 * o.s + q * 1500 * u); if (x < -r * 2) return;
    ell(g, x, o.y + 4, r, r * 0.22, 'rgba(0,0,0,.35)'); ell(g, x, y, r + 3, r + 3, INKLINE); ell(g, x, y, r, r, '#8d8898'); ell(g, x - r * 0.25, y - r * 0.3, r * 0.6, r * 0.5, '#aca7b8'); const a = -Math.max(0, q) * 9; for (let i = 0; i < 6; i++) { const t = a + i * 1.05, d = r * (0.35 + 0.3 * (i % 2)); ell(g, x + Math.cos(t) * d, y + Math.sin(t) * d, r * 0.17, r * 0.13, i % 3 ? '#66616f' : '#5fae4a'); }
    if (q > 0.05) for (let i = 0; i < 16; i++) faint(g, 1 - i / 16, () => dot(g, x + r * 0.6 + i * 9 * u, o.y - noise(i + Math.floor(o.k * 20)) * 26 * u, 7 * u, i % 2 ? '#c4a27a' : '#8a6a4a'));
  } },
  // Cinder Drake
  { name: 'Fire Breath', at: sweep, draw: (g, o) => { breath(g, o, on(o, -19, 20), ['#fff0b0', '#ffc24a', '#f0702a', '#c2331f'], 42); each(o, sweep, (p, t) => { if (t < 0 || t > 1) return; const u = unit(o); for (let i = -4; i <= 4; i++) { const h = (1 - t) * (40 - i * i * 1.6) * u * (0.6 + 0.4 * Math.sin(o.k * 22 + i * 2)); box(g, p[0] + i * 5 * u, p[1] - h, 5 * u, h, '#f0702a'); box(g, p[0] + i * 5 * u, p[1] - h * 0.5, 5 * u, h * 0.5, '#ffd36b'); } }); } },
  // Crystal Crab
  { name: 'Crystal Spikes', at: sweep, draw(g, o) {
    const u = unit(o), q = o.k - WIND; if (q < 0) { for (let i = 0; i < 9; i++) line(g, [o.x - i * 14 * o.k, o.y + 2], [o.x - (i + 1) * 14 * o.k, o.y + 2 + (i % 2 ? 4 : -3)], 3, '#9ff0ff'); gather(g, on(o, 0, 36), o.k, 40 * u, ['#9ff0ff', '#fff']); return; }
    const n = Math.floor(o.x / (24 * u)); for (let i = 0; i < n; i++) { const x = o.x - 40 * u - i * 24 * u, t = o.k - sweep(farOf(o, x)) + 0.06; if (t < 0 || x < 0) continue; const h = (44 + noise(i) * 42) * u * Math.min(1, t / 0.09) * (1 - clamp((t - 0.65) / 0.35)), base = o.y + ((i % 3) - 1.4) * 9 * u, lean = (noise(i * 3) - 0.5) * 0.4; if (h < 3) continue;
      for (const inked of [true, false]) for (let r = 0; r < h; r += 3) { const half = (1 - r / h) * 9 * u, cx = x + r * lean; if (inked) { box(g, cx - half - 2, base - r - 5, half * 2 + 4, 7, INKLINE); continue; } box(g, cx - half, base - r - 3, half, 3, '#dffcff'); box(g, cx, base - r - 3, half, 3, '#4fb8e8'); } }
  } },
  // Dusk Eye
  { name: 'Evil Gaze', at: sweep, draw(g, o) {
    const u = unit(o), q = o.k - WIND, eye = on(o, -4, 25); gather(g, eye, o.k, 60 * u, ['#ff9a3a', '#ff4a5a']); if (q < 0) return; const f = clamp((q - 0.1) / 0.55), a = 1 - clamp((q - 0.8) / 0.4), end: P = [o.x - 40 - f * (o.x - 10), o.y - 6 * u];
    faint(g, a, () => { line(g, eye, end, 20 * u, '#7a1f6a'); line(g, eye, end, 13 * u, '#ff4a5a'); line(g, eye, end, 5 * u, '#fff0b0'); ell(g, end[0], end[1], 26 * u, 9 * u, '#ffb04a'); }); for (let i = 0; i < 16; i++) { const x = o.x - 40 - ((i / 16) * f * (o.x - 10)); faint(g, 0.9 - q * 0.6, () => box(g, x, o.y - 4 - noise(i + Math.floor(o.k * 12)) * 20 * u, 5, 9, i % 2 ? '#ff8a3a' : '#ff4a5a')); }
    each(o, sweep, (p, t) => burst(g, mid(p, o), t, ['#ff4a5a', '#ffd36b'], 12, 40 * u));
  } },
  // Thorn Snapper
  { name: 'Strangling Vines', at: apart, draw(g, o) {
    const u = unit(o); each(o, apart, (p, t, n) => { const a = clamp((t + 0.45) / 0.45); if (a <= 0) { if (o.k > 0.3) for (let i = 0; i < 5; i++) dot(g, p[0] - 20 * u + i * 10 * u, p[1] + Math.sin(o.k * 30 + i) * 3, 5 * u, '#8a6a4a'); return; } const gone = clamp((t - 0.7) / 0.4);
      for (const m of [-1, 1]) { let was: P = [p[0] + m * 24 * u, p[1] + 3]; const steps = Math.floor(22 * a * (1 - gone)); for (let i = 1; i <= steps; i++) { const y = p[1] - i * 3.1 * u, x = p[0] + Math.sin(i * 0.42 + (m > 0 ? 0 : Math.PI) + n) * (22 - i * 0.35) * u, at: P = [x, y]; line(g, was, at, 8 * u, INKLINE); line(g, was, at, 5 * u, i % 2 ? '#3f9a4a' : '#5cc05a'); if (i % 4 === 0) { box(g, x + m * 5 * u, y - 2, 6 * u, 3 * u, '#ffe0e8'); } was = at; } if (steps > 20) ell(g, was[0], was[1], 7 * u, 6 * u, '#e8477a'); }
      burst(g, mid(p, o), t, ['#5cc05a', '#e8477a'], 10, 38 * u); });
  } },
  // Grave Warden
  { name: 'Hands of the Grave', at: atOnce, draw(g, o) {
    const u = unit(o), lamp = on(o, -14, 13); faint(g, 0.25 + 0.2 * Math.sin(o.k * 14), () => ell(g, lamp[0], lamp[1], 30 * u * clamp(o.k), 30 * u * clamp(o.k), '#7ff0e0'));
    each(o, atOnce, (p, t) => { const r = clamp((t + 0.6) / 0.6), gone = clamp((t - 0.7) / 0.4), up = r * (1 - gone); if (up <= 0) return; ell(g, p[0], p[1] + 2, 34 * u * up, 8 * u * up, '#123a3f'); for (const [m, tall] of [[-1, 44], [1, 52], [0, 26]] as const) { const h = tall * u * up, x = p[0] + m * 22 * u, close = t > 0 ? -m * 9 * u : 0; box(g, x - 5 * u, p[1] - h, 10 * u, h, INKLINE); box(g, x - 3 * u, p[1] - h, 6 * u, h, '#7ff0e0'); box(g, x + close - 9 * u, p[1] - h - 9 * u, 18 * u, 12 * u, INKLINE); box(g, x + close - 7 * u, p[1] - h - 7 * u, 14 * u, 8 * u, '#b9fff4'); for (let f = 0; f < 3; f++) { box(g, x + close - 8 * u + f * 6 * u, p[1] - h - 17 * u, 5 * u, 10 * u, INKLINE); box(g, x + close - 7 * u + f * 6 * u, p[1] - h - 16 * u, 3 * u, 9 * u, '#b9fff4'); } } burst(g, mid(p, o), t, ['#7ff0e0', '#fff'], 10, 40 * u); });
  } },
  // Rune Totem
  { name: 'Rune Burst', at: atOnce, draw(g, o) {
    const u = unit(o); each(o, atOnce, (p, t, n) => { const r = clamp(o.k / 0.9), over = clamp((t - 0.6) / 0.4), a = 1 - over; faint(g, a, () => { for (let i = 0; i < 26; i++) { const b = (i * TAU) / 26 + o.k * 1.5; if (i / 26 < r) dot(g, p[0] + Math.cos(b) * 32 * u, p[1] + Math.sin(b) * 9 * u, 4 * u, i % 2 ? '#ffd36b' : '#5ff0c0'); } });
      if (t < 0) { const y = p[1] - (62 + 6 * Math.sin(o.k * 8 + n)) * u, c = o.k > 0.6 ? '#fff3b0' : '#5ff0c0'; if (r > 0.4) { line(g, [p[0], y - 9 * u], [p[0], y + 9 * u], 4 * u, c); line(g, [p[0] - 7 * u, y - 3 * u], [p[0], y - 9 * u], 4 * u, c); line(g, [p[0] + 7 * u, y + 3 * u], [p[0], y - 1 * u], 4 * u, c); } } else faint(g, a, () => { const wide = 46 * u * Math.min(1, t / 0.07) * (1 - over * 0.7); box(g, p[0] - wide / 2, 0, wide, p[1], '#2fa88a'); box(g, p[0] - wide / 3, 0, wide / 1.5, p[1], '#8affd8'); box(g, p[0] - wide / 7, 0, wide / 3.5, p[1], '#fffbe0'); }); burst(g, [p[0], p[1] - 6], t, ['#ffd36b', '#8affd8'], 14, 48 * u); });
  } },
  // Frost Wyrm
  { name: 'Ice Breath', at: sweep, draw(g, o) {
    const u = unit(o); breath(g, o, on(o, -14, 26), ['#ffffff', '#d8f6ff', '#9adcf8', '#6ab8ea'], 46);
    each(o, sweep, (p, t) => { if (t < 0) return; const a = 1 - clamp((t - 0.75) / 0.12), h = 62 * u * Math.min(1, t / 0.1), w = 58 * u; faint(g, a * 0.72, () => { box(g, p[0] - w / 2, p[1] - h, w, h + 4, '#a8e4fa'); }); faint(g, a, () => { box(g, p[0] - w / 2, p[1] - h, w, 3, '#fff'); box(g, p[0] - w / 2, p[1] - h, 3, h + 4, '#fff'); box(g, p[0] + w / 2 - 3, p[1] - h, 3, h + 4, '#5aa8dc'); line(g, [p[0] - w * 0.25, p[1] - h * 0.8], [p[0] - w * 0.05, p[1] - h * 0.5], 4 * u, '#fff'); for (const x of [-0.5, -0.1, 0.3]) box(g, p[0] + x * w, p[1] - h - 7 * u, 8 * u, 8 * u, '#d8f6ff'); }); burst(g, mid(p, o), t - 0.8, ['#d8f6ff', '#6ab8ea', '#fff'], 16, 50 * u, 7); });
  } },
  // Void Jelly
  { name: 'Chain Shock', at: apart, draw(g, o) {
    const u = unit(o), from = on(o, 0, 14), seed = Math.floor(o.k * 18) * 13; if (o.k < WIND) { for (let i = 0; i < 4; i++) bolt(g, from, on(o, (noise(seed + i) - 0.5) * 60, noise(seed + i * 5) * 44), seed + i * 9, 3, i % 2 ? '#7fe8ff' : '#fff'); return; }
    let was: P = from; const l = [...o.to].sort((a, b) => b[0] - a[0]); l.forEach((p, i) => { const t = o.k - apart(farOf(o, p[0])), m = mid(p, o); if (t > -0.1 && t < 0.75) { bolt(g, was, m, seed + i * 31, 7 * u, '#5a4ae0'); bolt(g, was, m, seed + i * 31, 3 * u, '#dff8ff'); if (t > 0) for (let b = 0; b < 3; b++) bolt(g, m, [m[0] + (noise(seed + b + i) - 0.5) * 80 * u, m[1] + (noise(seed + b * 7 + i) - 0.5) * 70 * u], seed + b * 3, 2, '#7fe8ff'); } burst(g, m, t, ['#7fe8ff', '#fff'], 10, 38 * u); was = m; });
  } },
  // Night Stalker
  { name: 'Shadow Claws', at: apart, veil: (k) => ['#07040f', 0.35 * clamp(k) * (1 - clamp((k - 2.1) / 0.5))], draw(g, o) {
    const u = unit(o);
    each(o, apart, (p, t, n) => { const m = mid(p, o); if (t < 0) { if (o.k > 0.35 && Math.floor(o.k * 6 + n) % 5) for (const e of [-1, 1]) { box(g, m[0] + e * 9 * u - 5 * u, m[1] - 48 * u, 10 * u, 4 * u, '#c8ff5a'); box(g, m[0] + e * 9 * u - 1, m[1] - 48 * u, 2, 4 * u, INKLINE); } return; } const f = clamp(t / 0.12), a = 1 - clamp((t - 0.35) / 0.4); faint(g, a, () => { for (let i = -1; i <= 1; i++) { const x = m[0] + i * 17 * u; for (let s = 0; s <= 24 * f; s++) { const q = s / 24, w = Math.sin(q * Math.PI) * 9 * u + 1, cx = x + (30 - 60 * q) * u, cy = m[1] + (-40 + 74 * q) * u; box(g, cx - w / 2 - 2, cy, w + 4, 5 * u, '#5a1f8a'); box(g, cx - w / 2, cy, w, 4 * u, q < 0.5 ? '#fff' : '#e0b8ff'); } } }); burst(g, m, t - 0.1, ['#c8ff5a', '#8a4ad0'], 10, 44 * u); });
  } },
  // Plague Crown
  { name: 'Tongue Lash', at: sweep, draw(g, o) {
    const u = unit(o), q = o.k - WIND, mouth = on(o, -4, 13); if (q < 0) { for (let i = 0; i < 7; i++) { const a = (o.k * 1.2 + i / 7) % 1; faint(g, 1 - a, () => ell(g, mouth[0] - 20 * u + i * 9 * u, mouth[1] + a * 26 * u, 4 * u, 5 * u, '#b0e04a')); } return; }
    const f = q < 0.65 ? clamp((q - 0.1) / 0.55) : 1 - clamp((q - 0.8) / 0.4); if (f <= 0) return; const long = f * (o.x - 14), path = (d: number): P => [mouth[0] - d, mouth[1] + (o.y - 24 * u - mouth[1]) * clamp(d / 90) + Math.sin(d / 38 - o.k * 16) * 10 * u * clamp(d / 60)]; for (const [w, c] of [[21, INKLINE], [15, '#ff6a94'], [4, '#ffc0d0']] as const) for (let d = 0; d < long; d += 5) dot(g, path(d)[0], path(d)[1] - (w === 4 ? 4 * u : 0), w * u, c); const e = path(long); ell(g, e[0], e[1], 19 * u, 15 * u, INKLINE); ell(g, e[0], e[1], 16 * u, 12 * u, '#ff6a94'); ell(g, e[0] - 4 * u, e[1] - 4 * u, 6 * u, 4 * u, '#ffc0d0');
    each(o, sweep, (p, t) => burst(g, mid(p, o), t, ['#b0e04a', '#ff6a94', '#e4ff9a'], 14, 46 * u, 6));
  } },
  // Ashen Lich
  { name: 'Soul Drain', at: atOnce, draw(g, o) {
    const u = unit(o), hand = on(o, -16, 32); faint(g, clamp(o.k) * (1 - clamp((o.k - 2.2) / 0.4)), () => { const r = (8 + 10 * clamp((o.k - WIND) / 0.9)) * u; ell(g, hand[0], hand[1], r + 6, r + 6, '#5a1420'); ell(g, hand[0], hand[1], r, r, '#ff7a4a'); ell(g, hand[0], hand[1], r * 0.5, r * 0.5, '#fff0c0'); });
    each(o, atOnce, (p, t, n) => { const m = mid(p, o); if (o.k > 0.5 && t < 1) for (let i = 0; i < 20; i++) { const b = (i * TAU) / 20 + o.k * 5; dot(g, m[0] + Math.cos(b) * 34 * u, m[1] + Math.sin(b) * 30 * u, 4 * u, i % 2 ? '#ff5a4a' : '#8a1f3a'); } if (t > -0.1 && t < 1.1) for (let i = 0; i < 16; i++) { const a = (t * 1.3 + i / 16) % 1, x = m[0] + (hand[0] - m[0]) * a, y = m[1] + (hand[1] - m[1]) * a - Math.sin(a * Math.PI) * 44 * u + Math.sin(a * 12 + i + n) * 5; ell(g, x, y, (8 - a * 4) * u, (8 - a * 4) * u, i % 3 ? '#ffb08a' : '#fff3e0'); if (i % 4 === 0) { dot(g, x - 3 * u, y - 1, 2, INKLINE); dot(g, x + 3 * u, y - 1, 2, INKLINE); } } });
  } },
  // Obsidian Titan
  { name: 'Meteor Fall', at: apart, veil: (k) => ['#7a1f0a', 0.28 * clamp(k) * (1 - clamp((k - 2.1) / 0.5))], draw(g, o) {
    const u = unit(o); each(o, apart, (p, t, n) => {
      if (t < 0) { const r = clamp(o.k / 0.8); ell(g, p[0], p[1], 34 * u * r, 9 * u * r, 'rgba(255,90,40,.55)'); const f = clamp((t + 0.42) / 0.42); if (f > 0) { const x = p[0] + (1 - f) * 150 * u, y = p[1] - 18 * u - (1 - f) * (p[1] + 40); for (let i = 12; i > 0; i--) dot(g, x + i * 6 * u, y - i * 9 * u, (22 - i * 1.4) * u, i < 4 ? '#fff0b0' : i < 8 ? '#ffb02e' : '#e0461f'); ell(g, x, y, 18 * u, 17 * u, INKLINE); ell(g, x, y, 15 * u, 14 * u, '#4a3a4a'); line(g, [x - 8 * u, y - 2], [x + 6 * u, y + 5 * u], 3, '#ffb02e'); line(g, [x, y - 9 * u], [x + 2, y + 2], 3, '#ff7a2a'); } return; }
      burst(g, [p[0], p[1] - 12 * u], t, ['#fff0b0', '#ffb02e', '#e0461f', '#4a3a4a'], 22, 74 * u, 9); if (t < 0.12) ell(g, p[0], p[1] - 14 * u, 40 * u, 34 * u, '#fff0b0'); faint(g, 1 - t / 1.1, () => { ell(g, p[0], p[1] + 2, 36 * u, 8 * u, '#2a1a1e'); for (let i = -3; i <= 3; i++) box(g, p[0] + i * 8 * u, p[1] - 4 - noise(i + n + Math.floor(o.k * 14)) * 16 * u, 6 * u, 14 * u, i % 2 ? '#ff7a2a' : '#ffc24a'); }); });
  } },
  // Eclipse Dragon
  { name: 'Eclipse', at: apart, veil: (k) => ['#0a0418', 0.4 * clamp(k / 0.8) * (1 - clamp((k - 2.3) / 0.4))], draw(g, o) {
    const u = unit(o), a = clamp(o.k / 0.8) * (1 - clamp((o.k - 2.3) / 0.4)), sx = o.w * 0.42, sy = (o.small ? 24 : 70); faint(g, a, () => { for (let i = 0; i < 24; i++) { const b = (i * TAU) / 24 + o.k * 0.6, r = (40 + 9 * Math.sin(o.k * 9 + i * 2)) * u; line(g, [sx + Math.cos(b) * 28 * u, sy + Math.sin(b) * 28 * u], [sx + Math.cos(b) * r, sy + Math.sin(b) * r], 4 * u, i % 2 ? '#ffd36b' : '#b06aff'); } ell(g, sx, sy, 30 * u, 30 * u, '#ffd36b'); ell(g, sx + 2 * (1 - clamp(o.k)) * 30, sy, 28 * u, 28 * u, '#0a0418'); });
    const heads = [on(o, -8, 34), on(o, 5, 33), on(o, -15, 18)]; if (o.k < WIND) { for (const h of heads) gather(g, h, o.k, 30 * u, ['#d8a0ff', '#8a3ae0']); return; }
    each(o, apart, (p, t, n) => { const m = mid(p, o); if (t < -0.12 || t > 0.6) { burst(g, m, t - 0.1, ['#d8a0ff', '#ffd36b'], 12, 50 * u); return; } const f = heads[n % 3]!, w = 1 - clamp((t - 0.3) / 0.3); faint(g, w, () => { line(g, f, m, 18 * u, '#4a1a8a'); line(g, f, m, 11 * u, '#a04af0'); line(g, f, m, 4 * u, '#fff0ff'); line(g, [sx, sy + 30 * u], m, 5 * u, '#ffd36b'); }); burst(g, m, t, ['#d8a0ff', '#ffd36b', '#fff'], 16, 56 * u, 7); });
  } },
  ...NEWDANGERS,
];
/** The monster's width, height and lift: it draws itself up, throws itself into it, and settles. */
export function rear(k: number, tall: number): [number, number, number] {
  if (k < WIND) { const p = k / WIND, shiver = Math.sin(k * 60) * 0.02 * p; return [1 - 0.08 * p + shiver, 1 + 0.12 * p, 0]; }
  const p = clamp((k - WIND) / 0.5); return [1 + 0.16 * (1 - p), 1 - 0.14 * (1 - p), -Math.sin(p * Math.PI) * tall * 0.05];
}
/** How dark the field gets, so that the attack stands out. */
export const gloom = (k: number): number => 0.4 * clamp(k / 0.4) * clamp((SPENT - k) / 0.5);
/** Draws one, for a strip as well. */
export function drawDanger(g: Ctx, d: Danger, o: Scene): void {
  if (!o.small || !d.wide) { d.draw(g, o); return; } const u = 0.6, f = (n: number): number => n / u;
  g.save(); g.scale(u, u); d.draw(g, { ...o, small: false, x: f(o.x), y: f(o.y), s: f(o.s), w: f(o.w), h: f(o.h), to: o.to.map(([a, b]): P => [f(a), f(b)]) }); g.restore();
}
