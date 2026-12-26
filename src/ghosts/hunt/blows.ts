/**
 * The nine ways a monster strikes. The roll and the damage are the same for all of them (wounds.ts); only what is seen
 * differs. Seconds, and pixels of the field. Which monster strikes how is at the end.
 */
import { ell, INKLINE, type Ctx, type P } from './brush';
import { drawWave, reaches, slam, SLAMMED } from './slam';
import { STINGER } from './foes';
/** The monster's feet and how tall it is, the feet of the ghosts, and the left and right edge of what is seen. */
export type Scene = { x: number; y: number; tall: number; to: P[]; left: number; w: number };
export type Pose = { x: number; y: number; w: number; h: number };
export type Kind = { at: (x: number, o: Scene) => number; pose: (t: number, o: Scene) => Pose; draw: (g: Ctx, t: number, o: Scene, c: string[]) => void };
const cl = (n: number): number => Math.max(0, Math.min(1, n)), ease = (n: number): number => { const k = cl(n); return k * k * (3 - 2 * k); }, noise = (n: number): number => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); }, still: Pose = { x: 0, y: 0, w: 1, h: 1 };
const box = (g: Ctx, x: number, y: number, w: number, h: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); }, dot = (g: Ctx, x: number, y: number, s: number, c: string): void => box(g, x - s / 2, y - s / 2, s, s, c);
const dim = (g: Ctx, a: number, f: () => void): void => { if (a <= 0) return; g.globalAlpha = cl(a); f(); g.globalAlpha = 1; }, burst = (g: Ctx, [x, y]: P, t: number, c: string[], n = 12, far = 34): void => { if (t < 0 || t > 0.45) return; const q = t / 0.45; dim(g, 1.3 - q, () => { for (let i = 0; i < n; i++) { const a = (i * Math.PI * 2) / n + 0.3, r = 8 + far * q; dot(g, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, 6 - 3 * q, c[i % c.length]!); } }); };
const ink = (g: Ctx, pts: P[], w: (k: number) => number, c: string[]): void => { for (const [o, q] of [[4, INKLINE], [0, c[0]!]] as [number, string][]) pts.forEach(([x, y], i) => dot(g, x, y, w(i / pts.length) + o, q)); pts.forEach(([x, y], i) => dot(g, x - 1, y - w(i / pts.length) * 0.22, w(i / pts.length) * 0.45, c[1]!)); };
const body = ([x, y]: P): P => [x, y - 26], each = (o: Scene, k: Kind, t: number, f: (p: P, t: number, i: number) => void): void => o.to.forEach((p, i) => f(p, t - k.at(p[0], o), i));
const share = (x: number, o: Scene): number => cl((o.x - x) / o.x);
/** How far one flies until it is out of sight. */
const off = (o: Scene): number => o.x - o.left + 130;
const swoop = (t: number, o: Scene): Pose => { if (t < 0.45) { const p = ease(t / 0.45); return { x: 22 * p, y: -34 * p, w: 1, h: 1 }; } if (t < 1.2) { const p = (t - 0.45) / 0.75; return { x: 22 - p * off(o), y: -34 + Math.sin(Math.min(1, p * 1.15) * Math.PI) * 46, w: 1.06, h: 0.94 }; } const p = ease((t - 1.3) / 0.6); return { x: (1 - p) * (o.w - o.x + 90), y: -30 * (1 - p), w: 1, h: 1 }; };
const run = (t: number, o: Scene): Pose => { const far = o.x - 95; if (t < 0.5) { const p = ease(t / 0.5); return { x: 20 * p, y: 0, w: 1 + 0.08 * p, h: 1 - 0.14 * p }; } if (t < 0.95) { const p = (t - 0.5) / 0.45; return { x: 20 - p * (far + 20), y: -Math.abs(Math.sin(p * Math.PI * 3)) * 10, w: 1.1, h: 0.94 }; } const p = ease((t - 1.1) / 0.8); return { x: -far * (1 - p), y: -Math.abs(Math.sin(p * Math.PI * 4)) * 5, w: 1, h: 1 }; };
const flight = (x: number, o: Scene): number => 0.34 + 0.3 * share(x, o);
/** The nearest ghost first, one stab after the other. */
const stabs = (x: number, o: Scene): number => 0.74 + Math.min(0.36, 0.8 / Math.max(1, o.to.length - 1)) * [...o.to].map((p) => p[0]).sort((a, b) => b - a).indexOf(x);
export const KINDS: Record<string, Kind> = {
  slam: { at: (x, o) => reaches(x, o.x), pose: (t, o) => { const [w, h, y] = slam(t, o.tall); return { x: 0, y, w, h }; }, draw: (g, t, o, c) => drawWave(g, t, o.x, o.y, Math.min(...o.to.map((p) => p[1]), o.y) - 6, Math.max(...o.to.map((p) => p[1]), o.y), c[0]!, false) },
  swoop: { at: (x, o) => 0.45 + (0.75 * (o.x + 22 - x)) / off(o), pose: swoop, draw(g, t, o, c) { if (t > 0.5 && t < 1.35) for (let i = 0; i < 22; i++) { const p = swoop(t - i * 0.012, o); dim(g, 0.7 - i * 0.03, () => box(g, o.x + p.x + 40 + i * 5, o.y + p.y - 20 - noise(i) * o.tall * 0.7, 26, 2, c[i % 2]!)); } each(o, KINDS.swoop!, t, (p, a, n) => { if (a < 0 || a > 0.8) return; for (let i = 0; i < 5; i++) dim(g, 1.2 - a * 1.4, () => box(g, p[0] - 26 + ((i * 23 + n * 9) % 52) + Math.sin(a * 9 + i) * 6, p[1] - 56 + a * 60 + i * 5, 7, 3, c[i % 2]!)); }); } },
  charge: { at: (x, o) => 0.5 + (0.45 * (o.x + 20 - x)) / (o.x - 75), pose: run, draw(g, t, o, c) { if (t < 0.5) for (let i = 0; i < 6; i++) dot(g, o.x + 40 + noise(i + Math.floor(t * 16)) * 34, o.y - noise(i * 3) * 14, 5, c[0]!); if (t > 0.5 && t < 1.25) for (let i = 0; i < 26; i++) { const u = 0.5 + i * 0.018; if (t < u) break; const p = run(u, o), a = (t - u) / 0.4; dim(g, 0.9 - a, () => dot(g, o.x + p.x + 40, o.y - 2 - a * 16 - noise(i) * 8, 6 + a * 9, c[i % 2]!)); } each(o, KINDS.charge!, t, (p, a) => burst(g, body(p), a, ['#fff', c[1]!])); } },
  spit: { at: (x, o) => 0.6 + flight(x, o), pose: (t) => (t < 0.5 ? { x: 9 * ease(t / 0.5), y: 0, w: 1 - 0.06 * ease(t / 0.5), h: 1 + 0.08 * ease(t / 0.5) } : t < 0.95 ? { x: 9 - 24 * Math.sin(cl((t - 0.5) / 0.45) * Math.PI), y: 0, w: 1.05, h: 0.96 } : still), draw(g, t, o, c) { const from: P = [o.x - 34, o.y - o.tall * 0.55]; if (t < 0.55) for (let i = 0; i < 10; i++) { const a = (t * 2 + i / 10) % 1; dot(g, from[0] + Math.cos(i * 2.4) * 40 * (1 - a), from[1] + Math.sin(i * 2.4) * 30 * (1 - a), 3 + a * 3, c[i % 2]!); }
    o.to.forEach((p, n) => { const m = body(p), all = flight(p[0], o); for (let k = 0; k < 3; k++) { const a = (t - 0.6 - k * 0.05) / all; if (a < 0 || a > 1) continue; const x = from[0] + (m[0] - from[0]) * a + k * 6, y = from[1] + (m[1] - from[1]) * a - Math.sin(a * Math.PI) * (46 + n * 8), r = 7 - k * 1.6; ell(g, x, y, r + 2, r + 2, INKLINE); ell(g, x, y, r, r, c[0]!); ell(g, x - r * 0.3, y - r * 0.35, r * 0.4, r * 0.35, c[1]!); } }); each(o, KINDS.spit!, t, (p, a) => { burst(g, body(p), a, c, 14, 30); if (a > 0 && a < 0.9) dim(g, 1 - a, () => ell(g, p[0], p[1] + 3, 10 + a * 22, 4, c[0]!)); }); } },
  slash: { at: (x, o) => 0.62 + 0.5 * share(x, o), pose: (t) => (t < 0.5 ? { x: 14 * ease(t / 0.5), y: 0, w: 1 - 0.04 * ease(t / 0.5), h: 1 + 0.05 * ease(t / 0.5) } : t < 1 ? { x: 14 - 44 * Math.sin(cl((t - 0.5) / 0.5) * Math.PI * 0.6), y: 0, w: 1.08, h: 0.95 } : { x: -28 * (1 - ease((t - 1) / 0.5)), y: 0, w: 1, h: 1 }), draw(g, t, o, c) { const q = (t - 0.55) / 0.62; if (q < 0 || q > 1.1) return; for (let tail = 5; tail >= 0; tail--) { const x = o.x - 20 - (q - tail * 0.022) * (o.x + 30), r = 40; dim(g, tail ? 0.34 - tail * 0.05 : 1, () => { for (let i = -20; i <= 20; i++) { const a = i / 20, px = x + (1 - Math.cos(a * 1.35)) * 30, y = o.y - 40 + a * r, w = 15 * (1 - a * a) + 2; if (!tail) box(g, px - w / 2 - 2, y - 2, w + 4, 5, INKLINE); } for (let i = -20; i <= 20; i++) { const a = i / 20, px = x + (1 - Math.cos(a * 1.35)) * 30, y = o.y - 40 + a * r, w = 15 * (1 - a * a) + 2; box(g, px - w / 2, y - 1, w, 3, c[0]!); if (!tail) box(g, px - w / 2, y - 1, w * 0.4, 3, '#fff'); } }); } each(o, KINDS.slash!, t, (p, a) => { if (a < 0 || a > 0.35) return; const m = body(p); dim(g, 1.2 - a * 3, () => { for (let i = -12; i <= 12; i++) dot(g, m[0] + i * 2.6, m[1] - i * 2, 5 - Math.abs(i) * 0.3, i % 3 ? '#fff' : c[1]!); }); }); } },
  lash: { at: (x, o) => 0.6 + 0.42 * share(x, o), pose: (t) => (t < 0.5 ? { x: 10 * ease(t / 0.5), y: 0, w: 1 + 0.04 * ease(t / 0.5), h: 1 - 0.06 * ease(t / 0.5) } : { x: t < 1.1 ? -10 : -10 * (1 - ease((t - 1.1) / 0.4)), y: 0, w: 1, h: 1 }), draw(g, t, o, c) { const out = cl((t - 0.5) / 0.55) * (1 - ease((t - 1.25) / 0.45)); if (out <= 0) { if (t < 0.5) for (let i = 0; i < 5; i++) dot(g, o.x - 50 - i * 9, o.y + 4 + Math.sin(t * 40 + i) * 3, 5, c[0]!); return; } const far = (o.x - 34) * out, pts: P[] = []; for (let i = 0; i <= 90; i++) { const k = i / 90; pts.push([o.x - 26 - k * far, o.y - 8 - Math.abs(Math.sin(k * Math.PI * 2.6 - t * 9)) * 26 * (0.35 + k) - (out < 1 ? k * k * 30 : 0)]); } ink(g, pts, (k) => 17 - k * 11, c); each(o, KINDS.lash!, t, (p, a) => { burst(g, body(p), a, ['#fff', c[1]!], 9, 28); if (a > 0 && a < 0.4) for (let i = 0; i < 6; i++) dot(g, p[0] - 24 + i * 9, p[1] - Math.sin((a / 0.4) * Math.PI) * (12 + (i % 3) * 9), 5, '#b8a27a'); }); } },
  sting: { at: (x, o) => stabs(x, o), pose: (t) => ({ x: t < 0.5 ? -80 * ease((t - 0.1) / 0.4) : -80 * (1 - ease((t - 1.65) / 0.4)), y: t < 0.5 ? -Math.abs(Math.sin(t * 25)) * 3 : 0, w: 1, h: 1 }), draw(g, t, o, c) {
    const x = o.x + KINDS.sting!.pose(t, o).x, base: P = [x + 33, o.y - 32], rest: P = [x - 26, o.y - 92 + Math.sin(t * 8) * 2]; let tip = rest, out = 0;
    for (const p of o.to) { const d = t - stabs(p[0], o), m = body(p), q = d < -0.24 || d > 0.2 ? 0 : d < 0 ? ((d + 0.24) / 0.24) ** 3 : d < 0.06 ? 1 : 1 - ease((d - 0.06) / 0.14); if (q > out) { out = q; tip = [rest[0] + (m[0] + 12 - rest[0]) * q, rest[1] + (m[1] - 8 - rest[1]) * q - Math.sin(q * Math.PI) * 26]; } }
    const up: P = [base[0] + 34 - out * 24, base[1] - 96 - out * 30], over: P = [tip[0] + 30 + out * 40, Math.min(tip[1] - 34, base[1] - 74 - out * 30)], pts: P[] = [], at = (k: number): P => { const i = 1 - k, f = (n: 0 | 1): number => i ** 3 * base[n] + 3 * i * i * k * up[n] + 3 * i * k * k * over[n] + k ** 3 * tip[n]; return [f(0), f(1)]; };
    for (let i = 0; i <= 130; i++) pts.push(at(i / 130)); ink(g, pts, (k) => 14 - k * 5, c); for (let i = 1; i < 8; i++) { const [a, b] = at(i / 8); dot(g, a, b, 3, '#ffe9bc'); }
    const [bx, by] = tip, was = at(0.94), l = Math.hypot(bx - was[0], by - was[1]) || 1, dx = (bx - was[0]) / l, dy = (by - was[1]) / l; ell(g, bx, by, 10, 9, INKLINE); ell(g, bx, by, 8, 7, c[0]!); ell(g, bx - 2, by - 2, 4, 3, c[1]!); for (const [w, q] of [[9, INKLINE], [5, '#8a3fc0']] as [number, string][]) for (let i = 0; i < 9; i++) dot(g, bx + dx * (7 + i * 2), by + dy * (7 + i * 2), Math.max(2, w * (1 - i / 10)), q);
    each(o, KINDS.sting!, t, (p, a) => { burst(g, body(p), a, ['#c77dff', '#8a3fc0', '#fff'], 14, 32); if (a > 0.05 && a < 0.9) for (let i = 0; i < 4; i++) dim(g, 1.1 - a, () => dot(g, p[0] - 12 + i * 8, p[1] - 44 - ((a * 60 + i * 11) % 34), 4, '#c77dff')); });
  } },
  zap: { at: (x, o) => 0.66 + 0.36 * share(x, o), pose: (t) => (t < 0.6 ? { x: Math.sin(t * 90) * 2 * (t / 0.6), y: 0, w: 1 + 0.05 * (t / 0.6), h: 1 + 0.05 * (t / 0.6) } : t < 0.8 ? { x: 8, y: 0, w: 0.96, h: 0.98 } : still), draw(g, t, o, c) { const from: P = [o.x - 14, o.y - o.tall * 0.56]; if (t < 0.6) { const p = t / 0.6; dim(g, 0.75, () => { ell(g, from[0] - 16, from[1], 4 + 11 * p, 4 + 11 * p, c[0]!); ell(g, from[0] - 16, from[1], 2 + 6 * p, 2 + 6 * p, '#fff'); }); for (let i = 0; i < 9; i++) { const a = (t * 2.4 + i / 9) % 1; dot(g, from[0] - 16 + Math.cos(i * 2.2) * 46 * (1 - a), from[1] + Math.sin(i * 2.2) * 40 * (1 - a), 4, c[1]!); } } // From one ghost to the next, the nearest first
    let was: P = [from[0] - 16, from[1]]; [...o.to].sort((a, b) => b[0] - a[0]).forEach((p, n) => { const m = body(p), a = t - KINDS.zap!.at(p[0], o); if (a > -0.05 && a < 0.5) { const seed = Math.floor(t * 22) + n * 9; for (const [w, q] of [[9, INKLINE], [6, c[0]!], [2, '#fff']] as [number, string][]) dim(g, 1.3 - a * 2, () => { let l = was; for (let i = 1; i <= 7; i++) { const k = i / 7, to: P = [was[0] + (m[0] - was[0]) * k, was[1] + (m[1] - was[1]) * k + (i < 7 ? (noise(seed + i) - 0.5) * 34 : 0)], s = Math.hypot(to[0] - l[0], to[1] - l[1]) / 3; for (let j = 0; j <= s; j++) dot(g, l[0] + ((to[0] - l[0]) * j) / s, l[1] + ((to[1] - l[1]) * j) / s, w, q); l = to; } }); burst(g, m, a, [c[1]!, '#fff'], 10, 30); } was = m; }); } },
  gust: { at: (x, o) => 0.6 + 0.6 * share(x, o), pose: (t) => { if (t < 0.55) { const p = ease(t / 0.55); return { x: 12 * p, y: -8 * p, w: 1 - 0.05 * p, h: 1 + 0.08 * p }; } return t < 1.2 ? { x: -8, y: -8 * (1 - (t - 0.55) / 0.65), w: 1.1, h: 0.94 } : still; }, draw(g, t, o, c) { for (let n = 0; n < 5; n++) { const q = (t - 0.52 - n * 0.09) / 0.68; if (q < 0 || q > 1.05) continue; const r = 22 + q * 44, x = o.x - 30 - q * (o.x - 10); dim(g, 1.15 - q * 0.6, () => { for (const [w, col] of [[7, INKLINE], [4, c[n % 2]!]] as [number, string][]) for (let i = -16; i <= 16; i++) { const a = (i / 16) * 1.15; dot(g, x - Math.cos(a) * r * 0.5 + r * 0.5, o.y - 44 + Math.sin(a) * r, w, col); } }); } if (t > 0.6) for (let i = 0; i < 26; i++) { const q = (t - 0.6) * 1.5 - noise(i) * 0.5; if (q > 0 && q < 1) dot(g, o.x - q * (o.x + 20), o.y - noise(i * 7) * 96, 4, c[i % 2]!); } } },
};

export type Way = { kind: keyof typeof KINDS; name: string; c: string[] };
const way = (kind: string, name: string, ...c: string[]): Way => ({ kind, name, c });
/** How each monster strikes, in the order of the pictures (foes.ts). */
export const BLOWS: Way[] = [
  way('slam', 'Body Slam', '#8a7a5a'), // Dust Slime
  way('swoop', 'Swoop', '#a98ae0', '#55398a'), // Gloom Bat
  way('spit', 'Spore Spit', '#d8c24a', '#fff0a8'), // Sporecap
  way('slash', 'Rusty Slash', '#d3e0f6', '#ffe08a'), // Bone Rattler
  way('slam', 'Fist Slam', '#7a8a5a'), // Moss Golem
  way('gust', 'Hot Wind', '#f0702a', '#ffc24a'), // Cinder Drake
  way('charge', 'Side Rush', '#c9b48a', '#a9ecff'), // Crystal Crab
  way('zap', 'Glare', '#ff4a5a', '#ffd36b'), // Dusk Eye
  way('lash', 'Vine Whip', '#2f8a42', '#8ce08a'), // Thorn Snapper
  way('slash', 'Spade Swing', '#a8ffe8', '#fff'), // Grave Warden
  way('zap', 'Rune Spark', '#3fc0ae', '#ffd36b'), // Rune Totem
  way('lash', 'Tail Whip', '#3f7fc0', '#a9ecff'), // Frost Wyrm
  way('zap', 'Sting Shock', '#b06af0', '#ff9ae8'), // Void Jelly
  way('charge', 'Pounce', '#6a5a9a', '#c4bcff'), // Night Stalker
  way('spit', 'Venom Spit', '#7ab83a', '#d8ff9a'), // Plague Crown
  way('spit', 'Soul Fire', '#4ab8f0', '#d8f6ff'), // Ashen Lich
  way('slam', 'Titan Slam', '#5a4a6a'), // Obsidian Titan
  way('swoop', 'Fly-over', '#ff8a4a', '#4a2f6a'), // Eclipse Dragon
  way('spit', 'Coin Spit', '#e8b030', '#fff3a0'), // Coin Mimic
  way('swoop', 'Dive', '#7fd4e6', '#fff3a0'), // Storm Harpy
  way('lash', 'Tentacle Lash', '#a83a6e', '#ff9ac0'), // Deep Kraken
  way('charge', 'Horn Rush', '#b8a27a', '#ffe08a'), // Iron Scarab
  way('sting', 'Venom Sting', '#a8702f', '#e0a850'), // Dune Stinger
  way('slam', 'Lava Leap', '#e0602a'), // Magma Toad
  way('slash', 'Saw Blade', '#c0cde4', '#ffc24a'), // Gear Colossus
  way('gust', 'Wing Dust', '#978df0', '#fff3c4'), // Moon Moth
  way('gust', 'Wail', '#8fe8e0', '#e8f6ff'), // Weeping Banshee
  way('lash', 'Root Whip', '#7a5230', '#b8854f'), // Elder Treant
  way('zap', 'Bad Signal', '#ff3a7a', '#3af0e0'), // Glitch Sprite
  way('slam', 'Club Smash', '#7a8ab0'), // Storm Cyclops
];
/** How long a blow takes, and how much it is drawn smaller in the strip. */
export const lasts = (w: Way): number => (w.kind === 'slam' ? SLAMMED : 2.1), SMALL = 0.6;
/** Whether the monster passes in front of the ghosts, and whether it is drawn without its tail. */
export const infront = (w: Way): boolean => w.kind === 'swoop' || w.kind === 'charge', tailless = (art: number, w: Way): boolean => art === STINGER && w.kind === 'sting';
