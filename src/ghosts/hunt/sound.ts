/**
 * The sounds of the Hunt, made while they play: no files. Every sound is a list of notes, a tone or a hiss that slides from
 * one pitch to another and dies away, so each weapon and each monster has its own. Seconds from when its picture starts.
 */
import type { ArmKey, Power } from './classes';

type Wave = 'sine' | 'square' | 'sawtooth' | 'triangle' | 'noise';
/** `from` and `to` in hertz; for a hiss it is the middle of its band. `v` is how loud, up to 1. `thin` narrows a hiss (0.9 is wide), and `peak` is the part of its time in which it swells, for a swish instead of a blow. */
export type Note = { at: number; dur: number; wave: Wave; from: number; to: number; v: number; thin?: number; peak?: number };
/** High tones hurt the ear, so what is above a limit is pulled down towards it: the higher, the more. */
const calm = (wave: Wave, f: number): number => { const [top, k] = wave === 'noise' ? [2200, 0.5] : [800, 0.35]; return f > top ? top * (f / top) ** k : f; };
const n = (at: number, dur: number, wave: Wave, from: number, to = from, v = 0.4): Note => ({ at, dur, wave, from: calm(wave, from), to: calm(wave, to), v });

// ---- what they are made of ----
const hiss = (at: number, dur: number, from: number, to: number, v = 0.4): Note[] => [n(at, dur, 'noise', from, to, v)];
const thud = (at: number, f = 130, v = 0.7): Note[] => [n(at, 0.22, 'sine', f, f * 0.35, v), n(at, 0.07, 'noise', 500, 250, v * 0.5)];
const boom = (at: number, f = 110, v = 0.8): Note[] => [n(at, 0.7, 'sine', f, 28, v), n(at, 0.6, 'noise', 700, 90, v * 0.7)];
const clang = (at: number, f = 700, v = 0.25): Note[] => [n(at, 0.22, 'square', f, f * 0.98, v), n(at, 0.34, 'triangle', f * 2.76, f * 2.7, v), n(at, 0.04, 'noise', 4000, 3000, v)];
const twang = (at: number, f = 330, v = 0.4): Note[] => [n(at, 0.16, 'triangle', f * 1.5, f, v), n(at, 0.1, 'sawtooth', f * 0.75, f * 0.5, v * 0.35), n(at, 0.05, 'noise', 2500, 1200, v * 0.6)];
const spark = (at: number, f = 1200, v = 0.25): Note[] => [n(at, 0.09, 'square', f, f * 0.5, v * 0.6), n(at, 0.16, 'sine', f, f * 1.4, v)];
const zap = (at: number, dur = 0.2, f = 900, v = 0.3): Note[] => [n(at, dur, 'sawtooth', f, f * 0.25, v), n(at + 0.03, dur, 'square', f * 1.9, f * 0.4, v * 0.45), n(at, dur, 'noise', 5000, 1800, v * 0.8)];
const crack = (at: number, v = 0.7): Note[] => [n(at, 0.05, 'noise', 6000, 3000, v), n(at + 0.03, 0.5, 'noise', 1800, 120, v), n(at, 0.5, 'sine', 90, 30, v * 0.8)];
const splat = (at: number, f = 300, v = 0.4): Note[] => [n(at, 0.14, 'noise', f * 3, f, v), n(at, 0.13, 'sine', f * 1.2, f * 0.4, v)];
const roar = (at: number, dur: number, f = 90, v = 0.35): Note[] => [n(at, dur, 'sawtooth', f * 1.3, f * 0.7, v), n(at, dur, 'sawtooth', f * 1.36, f * 0.74, v * 0.7), n(at, dur, 'noise', f * 8, f * 4, v * 0.6)];
/** A blade through the air and into something: the hiss opens fast and closes slowly. A lower `f` is a heavier blade. */
const cut = (at: number, f = 1, v = 0.6): Note[] => [n(at, 0.07 / f, 'noise', 900 * f, 3000 * f, v), n(at + 0.04 / f, 0.2 / f, 'noise', 2900 * f, 750 * f, v), n(at + 0.03, 0.1, 'sine', 190 * f, 80 * f, v * 0.6)];
/** A slim blade: a thin hiss that gets faster and louder and then stops dead. */
const swish = (at: number, v: number, dur = 0.19): Note[] => [{ at, dur, wave: 'noise', from: 1300, to: 5200, v, thin: 3, peak: 0.93 }];
/** Something heavy lands: a knock, a body that small speakers can play too, and the ground under it. */
const smash = (at: number, f = 80, v = 0.9): Note[] => [n(at, 0.05, 'noise', 1500, 450, v), n(at, 0.17, 'triangle', f * 2.6, f * 0.9, v * 0.8), n(at, 0.42, 'sine', f, 32, v), n(at + 0.02, 0.32, 'noise', 480, 110, v * 0.8)];
/** A thin edge or a rope through the air; a string, a drum, a bell, a pipe, a fist. */
const slim = (at: number, dur: number, v: number, from = 1500, to = 5000): Note => ({ ...n(at, dur, 'noise', from, to, v), thin: 3, peak: 0.85 });
const pluck = (at: number, f: number, v: number, dur = 0.5): Note[] => [n(at, dur, 'triangle', f, f, v), n(at, dur * 0.4, 'sawtooth', f, f, v * 0.25)], skin = (at: number, f: number, v: number): Note[] => [n(at, 0.3, 'sine', f, f * 0.5, v), n(at, 0.12, 'triangle', f * 1.9, f, v * 0.5), n(at, 0.03, 'noise', 1200, 600, v * 0.5)];
const bell = (at: number, f: number, v: number, dur = 0.8): Note[] => [n(at, dur, 'sine', f, f, v), n(at, dur * 0.6, 'sine', f * 1.5, f * 1.5, v * 0.4)], pipe = (at: number, f: number, dur: number, v: number): Note[] => [{ ...n(at, dur, 'sine', f, f, v), peak: 0.3 }, n(at, dur * 0.5, 'noise', 2000, 2400, v * 0.12)];
const thump = (at: number, f: number, v: number): Note[] => [n(at, 0.04, 'noise', 1400, 600, v), n(at, 0.12, 'triangle', f * 1.8, f, v * 0.7), n(at, 0.14, 'sine', f, f * 0.5, v * 0.7)];
/** Notes one after the other, `step` seconds apart: a tune that goes too high is played octaves lower, so it stays in tune. */
const run = (at: number, step: number, fs: number[], wave: Wave = 'square', dur = 0.12, v = 0.2): Note[] => { const low = 2 ** -Math.max(0, Math.ceil(Math.log2(Math.max(...fs) / (wave === 'square' ? 800 : 1050)))); return fs.map((f, i) => ({ at: at + i * step, dur, wave, from: f * low, to: f * low, v })); };
const many = (count: number, make: (i: number) => Note[]): Note[] => Array.from({ length: count }, (_, i) => make(i)).flat();
/** Uneven, but the same every time. */
const odd = (i: number): number => { const v = Math.sin((i + 1) * 127.1) * 43758.5453; return v - Math.floor(v); };
const coin = (at: number, v = 0.16, up = 1): Note[] => [n(at, 0.05, 'triangle', 587 * up, 587 * up, v * 1.5), n(at + 0.05, 0.16, 'triangle', 784 * up, 784 * up, v * 1.5)];
/** Everything `k` times as high. */
export const pitched = (l: Note[], k: number): Note[] => l.map((x) => ({ ...x, from: Math.max(25, x.from * k), to: Math.max(25, x.to * k) }));
/** Everything later, faster or softer. */
export const shifted = (l: Note[], late: number, fast = 1, loud = 1): Note[] => l.map((x) => ({ ...x, at: late + x.at / fast, dur: x.dur / fast, v: Math.min(1, x.v * loud) }));

// ---- the ghosts ----
/** `swing` starts with the attack, `hit` is one hit of it (nothing when the swing says it all), and `crit` starts with the finishing move (crit.ts says when that hits). */
type Weapon = { swing: Note[]; hit: Note[]; crit: Note[] };
export const WEAPONS: Record<ArmKey, Weapon> = {
  sword: { swing: swish(0.32, 0.76), hit: [], crit: [...[1, 1.12, 0.94, 1.06].flatMap((k, i) => pitched(swish(0.01 + i * 0.1, 0.38, 0.08), k)), ...pitched(swish(0.316, 0.74, 0.152), 0.92)] }, // A slim blade is all swing: it stops dead where it lands, and nothing thumps
  axe: { swing: hiss(0.36, 0.34, 280, 1000, 0.45), hit: [...cut(0, 0.5, 0.7), ...thud(0.02, 125, 0.75)], crit: [...hiss(0, 0.2, 350, 1300, 0.5), ...cut(0.2, 0.5, 0.95), ...thud(0.2, 120, 0.95), ...hiss(0.3, 0.45, 900, 200, 0.45)] },
  hammer: { swing: many(3, (i) => hiss(0.2 + i * 0.22, 0.2, 220, 550 + i * 90, 0.35)), hit: smash(0, 80, 0.9), crit: [...hiss(0, 0.24, 220, 650, 0.45), ...smash(0.24, 95, 1), ...boom(0.24, 85, 0.8), ...many(6, (i) => thud(0.42 + i * 0.1, 90 + odd(i) * 60, 0.3))] },
  short: { swing: [...twang(0.24, 440, 0.35), ...twang(0.58, 494, 0.35)], hit: [...thud(0, 260, 0.4), ...hiss(0, 0.05, 3000, 1500, 0.3)], crit: [...twang(0, 440), ...many(9, (i) => [...hiss(0.22 + i * 0.07, 0.12, 5000, 2200, 0.16), ...thud(0.42 + i * 0.07, 220 + odd(i) * 90, 0.28)])] },
  long: { swing: [n(0.1, 0.62, 'triangle', 90, 170, 0.12), ...twang(0.8, 220, 0.5), ...hiss(0.82, 0.13, 3500, 1800, 0.3)], hit: [...thud(0, 200, 0.65), ...hiss(0, 0.08, 2500, 900, 0.3)], crit: [n(0, 0.12, 'sine', 500, 2400, 0.35), n(0.1, 0.8, 'sine', 2400, 1200, 0.2), n(0.1, 0.8, 'triangle', 1605, 800, 0.2), ...thud(0.1, 190, 0.8)] },
  cross: { swing: [...hiss(0.12, 0.04, 2500, 2000, 0.25), ...twang(0.4, 150, 0.55), ...thud(0.4, 160, 0.4)], hit: [...thud(0, 180, 0.7), ...clang(0, 520, 0.1)], crit: [...many(6, (i) => hiss(i * 0.06, 0.06, 5000, 4000, 0.18)), ...boom(0.4, 150, 0.9), ...hiss(0.42, 0.6, 1400, 120, 0.5)] },
  wand: { swing: many(3, (i) => spark(0.34 + i * 0.14, 900 + i * 220, 0.2)), hit: spark(0, 1500, 0.28), crit: [...run(0, 0.07, [1568, 1319, 1175, 988, 784, 659], 'sine', 0.2, 0.22), ...many(5, (i) => spark(0.52 + i * 0.09, 1300 + odd(i) * 900, 0.22)), ...thud(0.52, 170, 0.5)] },
  staff: { swing: [n(0.1, 0.7, 'sawtooth', 80, 240, 0.14), n(0.1, 0.7, 'sine', 240, 720, 0.16)], hit: [...zap(0, 0.22, 1100, 0.3), ...crack(0, 0.35)], crit: [...zap(0, 0.4, 300, 0.18), ...many(4, (i) => [...zap([0, 0.1, 0.2, 0.29][i]! + 0.04, 0.16, 1300 - i * 150, 0.22), ...crack([0, 0.1, 0.2, 0.42][i]! + 0.02, i === 3 ? 0.8 : 0.3)])] },
  sphere: { swing: [n(0.1, 0.55, 'sine', 140, 560, 0.3), n(0.1, 0.55, 'triangle', 143, 570, 0.2)], hit: [n(0, 0.18, 'sine', 620, 300, 0.4), n(0, 0.18, 'square', 310, 150, 0.12)], crit: [n(0, 0.56, 'sine', 700, 60, 0.45), ...hiss(0, 0.56, 300, 4000, 0.25), ...boom(0.56, 100, 0.95), n(0.56, 0.7, 'triangle', 90, 1100, 0.15)] },
  daggers: { swing: [slim(0.32, 0.11, 0.7), slim(0.5, 0.11, 0.7, 1700, 4600)], hit: [slim(0, 0.05, 0.45, 3200, 2000)], crit: [{ ...n(0.02, 0.3, 'noise', 900, 300, 0.3), peak: 0.3 }, { ...n(0.3, 0.16, 'noise', 400, 1200, 0.25), peak: 0.7 }, slim(0.4, 0.12, 0.9), slim(0.47, 0.12, 0.9, 1800, 5400)] },
  wakizashi: { swing: [slim(0.31, 0.15, 0.8, 1300, 5200)], hit: [slim(0, 0.07, 0.4, 3600, 2400)], crit: [slim(0.16, 0.15, 0.9, 1300, 5400), { ...n(0.7, 0.24, 'noise', 4600, 2600, 0.35), thin: 4, peak: 0.15 }, n(0.74, 0.5, 'sine', 780, 775, 0.2), n(0.74, 0.35, 'sine', 1170, 1162, 0.05)] },
  shuriken: { swing: many(3, (i) => [slim(0.34 + i * 0.08, 0.1, 0.5, 2600, 4200), slim(0.44 + i * 0.08, 0.1, 0.45, 4200, 2600)]), hit: [{ ...n(0, 0.03, 'noise', 3200, 2200, 0.6), thin: 2 }, n(0, 0.06, 'triangle', 640, 420, 0.25)], crit: [...many(9, (i) => [slim(0.04 + i * 0.06, 0.08, 0.3 + i * 0.05, i % 2 ? 2200 : 3600, i % 2 ? 3800 : 2000)]), ...many(6, (i) => [{ ...n(0.6 + i * 0.025, 0.04, 'noise', 3800 - i * 200, 2400, 0.7), thin: 2 }]), slim(0.5, 0.12, 0.9)] },
  mace: { swing: [{ ...n(0.42, 0.24, 'noise', 400, 1300, 0.35), peak: 0.8 }], hit: [n(0, 0.05, 'noise', 1500, 600, 0.7), n(0, 0.2, 'triangle', 260, 120, 0.6), ...bell(0.01, 523, 0.22, 0.6)], crit: [...[262, 330, 392, 523].flatMap((f, i) => bell(i * 0.09, f, 0.18, 0.5)), n(0.4, 0.6, 'noise', 1600, 300, 0.6), n(0.4, 0.5, 'triangle', 220, 70, 0.7), ...[262, 392, 523, 659].map((f) => n(0.42, 0.9, 'sine', f, f, 0.2))] },
  book: { swing: [{ ...n(0.1, 0.22, 'noise', 1100, 2400, 0.4), thin: 1.4, peak: 0.6 }, ...bell(0.42, 392, 0.2, 0.4)], hit: [...bell(0, 587, 0.3, 0.6), n(0, 0.2, 'noise', 1500, 500, 0.3)], crit: [...[294, 330, 392, 440, 494, 587, 659].flatMap((f, i) => bell(i * 0.075, f, 0.2, 0.35)), ...[294, 440, 587, 740].map((f) => n(0.74, 0.6, 'sine', f, f, 0.26)), n(0.74, 0.4, 'noise', 1800, 400, 0.5), n(0.74, 0.3, 'triangle', 180, 80, 0.6)] },
  censer: { swing: [...many(5, (i) => [n(0.15 + i * 0.09, 0.05, 'triangle', 760 + (i % 2) * 180, 700, 0.26)]), { ...n(0.45, 0.6, 'noise', 500, 1100, 0.8), peak: 0.4 }], hit: many(3, (i) => [n(i * 0.05, 0.04, 'noise', 2600, 1800, 0.5), n(i * 0.05, 0.08, 'noise', 900, 500, 0.4)]), crit: [...many(6, (i) => [n(i * 0.08, 0.05, 'triangle', 700 + (i % 3) * 110, 680, 0.14)]), { ...n(0.05, 0.6, 'noise', 350, 1300, 0.6), peak: 0.9 }, n(0.6, 0.75, 'noise', 1200, 260, 0.7), ...bell(0.6, 392, 0.24), ...bell(0.62, 494, 0.2), ...many(7, (i) => [n(0.7 + i * 0.08, 0.04, 'noise', 2800, 1800, 0.3)])] },
  lute: { swing: [...[220, 277, 330, 440].flatMap((f, i) => pluck(0.18 + i * 0.018, f, 0.28, 0.4)), ...[247, 330, 415, 494].flatMap((f, i) => pluck(0.5 + i * 0.018, f, 0.28, 0.6))], hit: [n(0, 0.1, 'triangle', 330, 220, 0.3), n(0, 0.06, 'noise', 1300, 600, 0.3)], crit: [...[196, 247, 294, 392].flatMap((f, i) => pluck(i * 0.07, f, 0.2, 0.25)), ...[110, 165, 220, 330, 440, 554].flatMap((f, i) => [...pluck(0.4 + i * 0.012, f, 0.34, 0.95), n(0.4, 0.8, 'sawtooth', f, f * 0.995, 0.1)]), n(0.4, 0.3, 'noise', 1400, 300, 0.5)] },
  drum: { swing: [...skin(0.17, 150, 0.6), ...skin(0.34, 190, 0.35), ...skin(0.51, 150, 0.7), ...skin(0.68, 190, 0.35)], hit: [...skin(0, 120, 0.6), n(0, 0.18, 'noise', 420, 150, 0.4)], crit: [...skin(0.1, 150, 0.6), ...skin(0.22, 190, 0.4), ...skin(0.34, 130, 0.8), ...skin(0.46, 190, 0.5), ...skin(0.54, 190, 0.5), ...skin(0.62, 95, 1), n(0.62, 0.6, 'noise', 500, 120, 0.7), n(0.62, 0.5, 'triangle', 210, 60, 0.7)] },
  flute: { swing: ([[523, 0.18], [659, 0.18], [587, 0.18], [784, 0.36]] as [number, number][]).flatMap(([f, d], i) => pipe(0.2 + i * 0.15, f, d, 0.34)), hit: [n(0, 0.09, 'sine', 700, 380, 0.35), n(0, 0.05, 'noise', 1500, 800, 0.3)], crit: [...[523, 587, 659, 523, 659, 784, 698, 784].flatMap((f, i) => pipe(i * 0.1, f, 0.13, 0.32)), n(0.86, 0.4, 'sine', 150, 45, 0.8), n(0.86, 0.2, 'triangle', 280, 100, 0.5), n(0.86, 0.25, 'noise', 900, 250, 0.5), ...pipe(1.02, 659, 0.1, 0.24), ...pipe(1.14, 784, 0.22, 0.24)] },
  fists: { swing: [0.36, 0.5, 0.64, 0.8].map((h) => slim(h - 0.08, 0.08, 0.35)), hit: thump(0, 185, 0.55), crit: [...many(13, (i) => thump(0.14 + i * 0.05, 170 + (i % 3) * 35, 0.3)), slim(0.66, 0.18, 0.8), ...thump(0.84, 95, 1), n(0.84, 0.5, 'noise', 700, 130, 0.7)] },
  pole: { swing: [slim(0.14, 0.12, 0.35, 900, 2200), slim(0.27, 0.12, 0.45, 900, 2400), slim(0.4, 0.14, 0.6, 1000, 3000), slim(0.7, 0.13, 0.6, 1000, 3000)], hit: [n(0, 0.03, 'noise', 1700, 900, 0.65), n(0, 0.1, 'triangle', 400, 280, 0.45)], crit: [...many(7, (i) => [slim(0.02 + i * 0.11, 0.13, 0.3 + i * 0.06, 700 + i * 90, 1900 + i * 260)]), { ...n(0.05, 0.85, 'noise', 350, 1100, 0.45), peak: 0.8 }, ...thump(0.9, 85, 1), n(0.9, 0.4, 'noise', 600, 120, 0.7)] },
  nunchaku: { swing: many(3, (i) => [slim(0.3 + i * 0.16, 0.13, 0.55, 1100, 3400), n(0.34 + i * 0.16, 0.03, 'triangle', 760, 720, 0.08)]), hit: [n(0, 0.03, 'noise', 1900, 1000, 0.6), n(0, 0.08, 'triangle', 460, 330, 0.4)], crit: [...many(6, (i) => [slim(i * 0.1, 0.11, 0.3 + i * 0.07, 1000, 2600 + i * 200)]), n(0.1, 0.62, 'sawtooth', 90, 240, 0.2), { ...n(0.1, 0.62, 'noise', 400, 1300, 0.4), peak: 0.85 }, ...thump(0.72, 100, 1), n(0.72, 0.6, 'noise', 1100, 200, 0.7), n(0.72, 0.55, 'sine', 392, 196, 0.2)] },
  great: { swing: [{ ...n(0.44, 0.38, 'noise', 500, 2100, 0.6), thin: 1.3, peak: 0.85 }], hit: [n(0, 0.06, 'noise', 2200, 900, 0.7), n(0.02, 0.2, 'noise', 900, 300, 0.4), n(0, 0.16, 'triangle', 300, 150, 0.4)], crit: [...[262, 330, 392, 523].map((f, i) => n(i * 0.1, 0.62 - i * 0.1, 'sine', f, f, 0.16)), { ...n(0.36, 0.26, 'noise', 600, 3200, 0.8), thin: 1.3, peak: 0.9 }, n(0.62, 0.5, 'noise', 1600, 260, 0.7), n(0.62, 0.3, 'triangle', 240, 80, 0.6), ...bell(0.64, 523, 0.2, 0.6), ...bell(0.64, 659, 0.14, 0.6)] },
  spear: { swing: [slim(0.29, 0.15, 0.7, 1200, 4000), slim(0.59, 0.15, 0.8, 1200, 4400)], hit: [{ ...n(0, 0.04, 'noise', 2800, 1600, 0.75), thin: 1.6 }, n(0.01, 0.11, 'noise', 900, 400, 0.4)], crit: [{ ...n(0.08, 0.24, 'noise', 700, 2600, 0.6), peak: 0.2 }, n(0.1, 0.2, 'triangle', 262, 620, 0.2), { ...n(0.4, 0.26, 'noise', 3600, 1100, 0.7), thin: 2, peak: 0.95 }, n(0.4, 0.26, 'sine', 780, 330, 0.16), n(0.66, 0.6, 'noise', 1200, 180, 0.8), n(0.66, 0.35, 'triangle', 220, 65, 0.7), ...bell(0.7, 392, 0.2, 0.6), ...many(5, (i) => [{ ...n(0.7 + i * 0.05, 0.06, 'noise', 2400, 3400, 0.4), thin: 2, peak: 0.7 }])] },
  glaive: { swing: [{ ...n(0.34, 0.24, 'noise', 600, 2600, 0.75), thin: 1.4, peak: 0.86 }, { ...n(0.68, 0.22, 'noise', 2800, 700, 0.75), thin: 1.4, peak: 0.72 }], hit: [{ ...n(0, 0.05, 'noise', 2500, 1300, 0.65), thin: 1.3 }, n(0.01, 0.14, 'noise', 900, 350, 0.4)], crit: [{ ...n(0.02, 0.34, 'noise', 400, 1200, 0.4), peak: 0.85 }, { ...n(0.3, 0.26, 'noise', 700, 3400, 0.9), thin: 1.4, peak: 0.8 }, { ...n(0.34, 0.46, 'sawtooth', 130, 90, 0.26), peak: 0.35 }, { ...n(0.34, 0.46, 'sawtooth', 197, 131, 0.16), peak: 0.35 }, n(0.57, 0.5, 'noise', 1500, 260, 0.65), n(0.57, 0.24, 'triangle', 260, 100, 0.45), { ...n(0.6, 0.3, 'noise', 4200, 2600, 0.3), thin: 4, peak: 0.15 }] },
};
/** What a class does besides hitting, heard: a lucky number, a healing, a cheer for the next one, a free punch, a smite. */
export const POWERS_HEARD: Record<Power, Note[]> = {
  luck: [...pluck(0, 330, 0.24, 0.2), ...pluck(0.08, 494, 0.24, 0.2), ...pluck(0.16, 659, 0.26, 0.4)],
  heal: [...bell(0, 392, 0.2, 0.4), ...bell(0.1, 494, 0.2, 0.4), ...bell(0.2, 659, 0.24, 0.7), { ...n(0, 0.5, 'noise', 900, 2200, 0.1), peak: 0.5 }],
  cheer: [...pluck(0, 440, 0.2, 0.2), ...pluck(0.09, 554, 0.2, 0.2), ...pluck(0.18, 659, 0.24, 0.45), ...pipe(0.18, 784, 0.3, 0.2)],
  again: [{ ...n(0, 0.18, 'noise', 500, 1500, 0.45), peak: 0.85 }, { ...n(0, 0.2, 'sine', 330, 494, 0.16), peak: 0.7 }, ...thump(0.17, 190, 0.6), n(0.18, 0.45, 'sine', 392, 390, 0.14)],
  smite: [n(0, 0.05, 'noise', 2200, 1200, 0.5), n(0.01, 0.3, 'noise', 1300, 400, 0.45), ...bell(0, 330, 0.26, 0.6), ...bell(0, 494, 0.2, 0.6), ...bell(0.03, 659, 0.14, 0.5)] };
/** Without a class it is a branch, a fist, or nothing at all. */
export const FIST: Weapon = { swing: hiss(0.36, 0.14, 500, 1300, 0.25), hit: thud(0, 200, 0.55), crit: [...thud(0, 230, 0.9), ...hiss(0, 0.2, 1500, 400, 0.3)] };
export const MISS: Note[] = [...hiss(0, 0.16, 1800, 700, 0.22), n(0.02, 0.12, 'triangle', 330, 220, 0.12)];
/** A better weapon sounds a little brighter, and the critical ones (`shine`) of the last two tiers end in a chime. */
export const tiered = (l: Note[], tier: number, shine = false): Note[] => [...pitched(l, 1 + 0.02 * Math.max(0, tier - 1)), ...(shine && tier > 4 ? run((l[0]?.at ?? 0) + 0.04, 0.07, tier > 5 ? [1568, 2093, 2637] : [1568, 2093], 'sine', 0.2, 0.1) : [])];
/** The Commit Strike: the branch climbs, the seal closes, falls and lands (strike.ts). */
export const STRIKE: Note[] = [...run(0.15, 0.13, [262, 330, 392, 523, 659, 784, 1047], 'triangle', 0.2, 0.26), ...clang(1.25, 880, 0.14), n(1.6, 0.2, 'sawtooth', 1200, 150, 0.2), ...boom(1.8, 140, 0.95), ...run(1.95, 0.09, [523, 659, 784, 1047], 'square', 0.26, 0.14)];
export const HURT: Note[] = [...thud(0, 170, 0.4), n(0, 0.16, 'square', 420, 170, 0.12)], BLOCK: Note[] = [...clang(0, 430, 0.13), ...thud(0, 180, 0.3)];
export const DOWN: Note[] = run(0.05, 0.13, [392, 330, 262, 196], 'triangle', 0.24, 0.26);

// ---- the monsters' basic attacks: the times are those of blows.ts ----
const slam = (f: number, more: Note[] = []): Note[] => [n(0.05, 0.5, 'sawtooth', 60 * f, 110 * f, 0.16), ...hiss(0.55, 0.35, 300, 900, 0.25), ...boom(0.95, 105 * f, 0.85), ...hiss(1, 0.65, 500 * f, 160 * f, 0.35), ...more];
const swoop = (f: number, more: Note[] = []): Note[] => [n(0.05, 0.3, 'sawtooth', 700 * f, 1100 * f, 0.12), ...hiss(0.45, 0.7, 500 * f, 2600 * f, 0.5), ...hiss(1.3, 0.4, 1200 * f, 500 * f, 0.18), ...more];
const rush = (f: number, more: Note[] = []): Note[] => [...many(3, (i) => hiss(0.05 + i * 0.14, 0.1, 500, 300, 0.25)), ...many(6, (i) => thud(0.5 + i * 0.075, 130 * f, 0.4)), ...hiss(0.5, 0.45, 400 * f, 1500 * f, 0.35), ...more];
const spit = (f: number, more: Note[]): Note[] => [n(0.1, 0.4, 'sine', 180 * f, 420 * f, 0.2), ...splat(0.58, 420 * f, 0.4), ...hiss(0.62, 0.3, 900 * f, 1600 * f, 0.15), ...more];
const slash = (f: number, more: Note[] = []): Note[] => [...hiss(0.2, 0.25, 400, 700, 0.15), ...hiss(0.55, 0.45, 900 * f, 4200 * f, 0.5), n(0.55, 0.4, 'triangle', 1500 * f, 700 * f, 0.16), ...more];
const whip = (f: number, more: Note[] = []): Note[] => [...hiss(0.15, 0.35, 250 * f, 500 * f, 0.25), ...hiss(0.5, 0.35, 600 * f, 3000 * f, 0.35), ...hiss(0.86, 0.05, 5500, 3500, 0.6), n(0.86, 0.1, 'square', 900 * f, 250 * f, 0.14), ...more];
const spark3 = (f: number, more: Note[] = []): Note[] => [n(0.05, 0.55, 'square', 110 * f, 420 * f, 0.09), ...many(3, (i) => zap(0.66 + i * 0.12, 0.17, (1000 - i * 160) * f, 0.24)), ...more];
const gust = (f: number, more: Note[] = []): Note[] => [...hiss(0.05, 0.5, 300 * f, 700 * f, 0.2), ...hiss(0.55, 0.9, 1200 * f, 350 * f, 0.55), ...more];
/** In the order of the pictures (foes.ts). */
const BLOW_NOTES: Note[][] = [
  slam(1.5, splat(0.95, 260, 0.5)), // Dust Slime
  swoop(1.5, many(3, (i) => [n(0.1 + i * 0.09, 0.06, 'square', 2300, 2900, 0.08)])), // Gloom Bat
  spit(1.2, many(4, (i) => hiss(0.8 + i * 0.09, 0.08, 2600, 1800, 0.14))), // Sporecap
  slash(1, many(5, (i) => [n(0.1 + i * 0.07, 0.04, 'square', 700 + odd(i) * 500, 500, 0.12)])), // Bone Rattler
  slam(0.8, many(4, (i) => thud(1.15 + i * 0.12, 120 + odd(i) * 70, 0.25))), // Moss Golem
  gust(0.8, roar(0.4, 0.8, 90, 0.2)), // Cinder Drake
  rush(1.2, many(6, (i) => [n(0.1 + i * 0.06, 0.03, 'square', 1500, 1200, 0.1)])), // Crystal Crab
  spark3(0.8, [n(0.1, 0.5, 'sine', 300, 900, 0.18)]), // Dusk Eye
  whip(1.1, splat(0.2, 200, 0.2)), // Thorn Snapper
  slash(0.7, [n(0.1, 0.9, 'sine', 196, 147, 0.18)]), // Grave Warden
  spark3(0.6, run(0.1, 0.14, [196, 247, 294], 'triangle', 0.2, 0.18)), // Rune Totem
  whip(0.7, clang(0.86, 1700, 0.12)), // Frost Wyrm
  spark3(1.3, [n(0.1, 0.4, 'sine', 500, 250, 0.2)]), // Void Jelly
  rush(1, [...roar(0.1, 0.4, 130, 0.22), ...hiss(0.92, 0.12, 3500, 1800, 0.35)]), // Night Stalker
  spit(0.7, [n(0.05, 0.4, 'square', 95, 70, 0.14), ...splat(1.05, 240, 0.3)]), // Plague Crown
  spit(0.9, [n(0.6, 0.6, 'sine', 700, 350, 0.18), ...hiss(0.6, 0.5, 1500, 500, 0.25)]), // Ashen Lich
  slam(0.55, crack(0.97, 0.4)), // Obsidian Titan
  swoop(0.5, roar(0.1, 0.9, 65, 0.32)), // Eclipse Dragon
  spit(1.1, many(4, (i) => coin(0.62 + i * 0.11, 0.13, 1 + i * 0.06))), // Coin Mimic
  swoop(1.15, [n(0.08, 0.35, 'sawtooth', 1500, 2100, 0.14), ...zap(0.8, 0.15, 1400, 0.12)]), // Storm Harpy
  whip(0.6, [...splat(0.55, 160, 0.4), ...hiss(0.9, 0.5, 900, 300, 0.25)]), // Deep Kraken
  rush(0.7, clang(0.94, 420, 0.24)), // Iron Scarab
  [...many(4, (i) => hiss(0.1 + i * 0.09, 0.04, 2800, 2200, 0.2)), ...many(3, (i) => [...hiss(0.52 + i * 0.36, 0.2, 1200, 4500, 0.35), n(0.72 + i * 0.36, 0.16, 'sawtooth', 1900, 500, 0.2)])], // Dune Stinger
  slam(0.95, [...splat(0.96, 180, 0.5), ...many(5, (i) => hiss(1.1 + i * 0.11, 0.09, 1400, 700, 0.18))]), // Magma Toad
  slash(1.25, [n(0.1, 0.95, 'sawtooth', 160, 520, 0.16), n(0.1, 0.95, 'square', 163, 530, 0.08)]), // Gear Colossus
  gust(1.5, run(0.6, 0.1, [1047, 1319, 1568, 1976], 'sine', 0.24, 0.1)), // Moon Moth
  gust(1.1, [n(0.5, 1, 'sine', 880, 520, 0.3), n(0.5, 1, 'triangle', 890, 500, 0.18)]), // Weeping Banshee
  whip(0.45, many(4, (i) => hiss(0.1 + i * 0.1, 0.06, 900, 500, 0.3))), // Elder Treant
  spark3(1.7, many(7, (i) => [n(0.1 + i * 0.07, 0.05, 'square', 200 + Math.floor(odd(i) * 8) * 180, 200, 0.1)])), // Glitch Sprite
  slam(0.65, [n(0.1, 0.45, 'sawtooth', 120, 85, 0.24)]), // Storm Cyclops
];

// ---- the special attacks: a second of winding up, then the hits from about 1.35 to 1.75 (danger.ts) ----
/** The warning before every one of them. */
const wind = (f: number, wave: Wave = 'sawtooth'): Note[] => [n(0, 1, wave, 55 * f, 170 * f, 0.18), ...hiss(0, 1, 150 * f, 900 * f, 0.18)];
const three = (make: (at: number, i: number) => Note[], from = 1.4, step = 0.13): Note[] => many(3, (i) => make(from + i * step, i));
const DANGER_NOTES: Note[][] = [
  [...wind(1.4), ...many(14, (i) => [n(1.15 + i * 0.05, 0.07, 'sine', 900 + odd(i) * 900, 500, 0.13)]), ...hiss(1.35, 0.9, 5000, 3000, 0.35)], // Acid Rain
  [...wind(1.6), ...many(16, (i) => [n(0.8 + i * 0.06, 0.05, 'square', 2000 + odd(i) * 1500, 2600, 0.07)]), ...hiss(1.05, 0.8, 900, 2800, 0.45)], // Night Swarm
  [...wind(1), ...splat(1, 260, 0.5), ...hiss(1.1, 1.2, 700, 350, 0.55)], // Spore Cloud
  [...wind(1.2), ...many(14, (i) => [n(1 + i * 0.055, 0.05, 'square', 500 + odd(i) * 900, 400, 0.15)]), ...three((t) => thud(t, 220, 0.5))], // Bone Storm
  [...wind(0.7), ...thud(1.1, 90, 0.8), ...many(9, (i) => thud(1.15 + i * 0.07, 80 + odd(i) * 25, 0.45)), ...hiss(1.1, 0.8, 200, 120, 0.6)], // Rolling Boulder
  [...wind(0.9), ...roar(1, 1, 100, 0.4), ...hiss(1, 1.2, 1500, 400, 0.7)], // Fire Breath
  [...wind(1.3), ...three((t, i) => [...clang(t, 900 + i * 150, 0.24), ...thud(t, 190, 0.5)]), ...run(1.8, 0.06, [2093, 2637, 3136], 'sine', 0.3, 0.1)], // Crystal Spikes
  [...wind(1, 'sine'), n(1, 0.9, 'sawtooth', 1400, 180, 0.3), n(1, 0.9, 'sine', 2100, 260, 0.25)], // Evil Gaze
  [...wind(0.8), ...many(7, (i) => hiss(0.8 + i * 0.1, 0.09, 500 + i * 90, 900, 0.3)), ...three((t) => [n(t, 0.35, 'sawtooth', 150, 75, 0.25)], 1.4, 0.03)], // Strangling Vines
  [...wind(0.6, 'sine'), n(0.8, 1.3, 'triangle', 147, 98, 0.35), n(0.8, 1.3, 'sine', 156, 104, 0.3), ...three((t) => hiss(t, 0.2, 500, 200, 0.45))], // Hands of the Grave
  [...run(0, 0.2, [147, 196, 247, 294, 392], 'triangle', 0.3, 0.28), ...boom(1.35, 150, 0.8), ...run(1.4, 0.06, [784, 988, 1175, 1568], 'square', 0.22, 0.14)], // Rune Burst
  [...wind(1.1), ...hiss(1, 1.2, 3500, 1400, 0.65), ...many(6, (i) => [n(1.2 + i * 0.13, 0.2, 'sine', 1800 + odd(i) * 1500, 1500, 0.12)])], // Ice Breath
  [...wind(1.5, 'square').map((x) => ({ ...x, v: x.v * 0.6 })), ...many(6, (i) => zap(1.05 + i * 0.12, 0.2, 1500 - i * 150, 0.28))], // Chain Shock
  [...wind(0.8), ...roar(0.7, 0.4, 120, 0.3), ...three((t) => [...hiss(t, 0.13, 1200, 5000, 0.55), ...hiss(t + 0.05, 0.12, 1000, 4500, 0.4)])], // Shadow Claws
  [n(0, 0.9, 'square', 90, 60, 0.18), ...hiss(1, 0.5, 500, 2400, 0.4), n(1, 0.5, 'sine', 250, 800, 0.35), ...three((t) => splat(t, 240, 0.45))], // Tongue Lash
  [...wind(0.7, 'sine'), n(1.2, 1.1, 'sine', 900, 1500, 0.22), n(1.2, 1.1, 'triangle', 600, 1010, 0.2), n(1.2, 1.1, 'sine', 95, 60, 0.45)], // Soul Drain
  [...wind(0.7), ...three((t) => [n(t - 0.38, 0.38, 'sine', 1500, 300, 0.2), ...boom(t, 110, 0.65)], 1.42, 0.15)], // Meteor Fall
  [...wind(0.5), n(0.2, 1.1, 'triangle', 110, 55, 0.4), ...roar(1, 1, 60, 0.4), ...boom(1.4, 90, 0.9), n(1.4, 0.9, 'sine', 1200, 200, 0.18)], // Eclipse
  [...run(0, 0.1, [523, 659, 784, 1047, 784, 1047, 1319], 'square', 0.1, 0.13), ...many(16, (i) => coin(1.1 + i * 0.06, 0.11, 0.8 + odd(i) * 0.7)), ...three((t) => thud(t, 240, 0.4))], // Jackpot
  [...wind(1.5), n(0.5, 0.5, 'sawtooth', 1300, 2100, 0.16), ...many(12, (i) => hiss(1.05 + i * 0.065, 0.09, 4500, 2300, 0.3))], // Feather Storm
  [...wind(0.6), ...hiss(0.9, 0.7, 250, 1100, 0.7), ...hiss(1.45, 1, 1800, 250, 0.75), n(1, 1.1, 'sine', 70, 40, 0.6)], // Tidal Wave
  [...hiss(0, 1, 2200, 3200, 0.2), ...many(24, (i) => [n(0.95 + i * 0.038, 0.03, 'square', 900 + odd(i) * 1300, 800, 0.13)]), ...hiss(1, 0.9, 1800, 3000, 0.35)], // Iron Swarm
  [...hiss(0, 1.1, 400, 1700, 0.45), ...hiss(1, 1.3, 1900, 600, 0.75), n(0.9, 1.2, 'sine', 320, 190, 0.16)], // Sandstorm
  [...wind(0.7), ...boom(0.78, 120, 0.7), ...three((t) => [...boom(t, 170, 0.45), ...splat(t, 220, 0.35)], 1.42, 0.15)], // Eruption
  [...wind(0.8, 'square').map((x) => ({ ...x, v: x.v * 0.6 })), ...many(9, (i) => clang(1 + i * 0.09, 300 + odd(i) * 400, 0.17)), ...hiss(1, 0.9, 600, 1200, 0.3)], // Gear Avalanche
  [...run(0, 0.16, [1047, 988, 784, 659, 523, 392], 'sine', 0.4, 0.2), ...three((t, i) => [n(t - 0.4, 0.4, 'sine', 2200, 700, 0.16), ...thud(t, 200, 0.5), ...run(t, 0.05, [1319 + i * 200, 1760 + i * 200], 'sine', 0.35, 0.14)], 1.45, 0.15)], // Moonfall
  [n(0, 1, 'sine', 220, 520, 0.22), n(1, 1.2, 'sawtooth', 1100, 1500, 0.17), n(1, 1.2, 'sine', 1120, 1650, 0.32), n(1.02, 1.2, 'triangle', 1660, 1250, 0.18)], // Death Scream
  [...many(6, (i) => hiss(i * 0.15, 0.12, 2500, 3500, 0.2)), ...three((t, i) => [n(t - 0.4, 0.4, 'sine', 900, 350, 0.18), ...thud(t, 140 + i * 15, 0.85), n(t + 0.02, 0.18, 'sine', 180, 420, 0.25)], 1.42, 0.15)], // Giant Apples
  [...many(12, (i) => [n(i * 0.08, 0.06, 'square', 150 + Math.floor(odd(i) * 12) * 140, 150, 0.12)]), n(1, 0.7, 'square', 466, 466, 0.16), n(1, 0.7, 'square', 233, 233, 0.16), ...run(1.75, 0.14, [392, 330, 262], 'square', 0.13, 0.15)], // Blue Screen
  [...wind(0.7), ...hiss(0.2, 0.8, 120, 200, 0.55), ...three((t) => [...zap(t, 0.12, 1500, 0.22), ...crack(t, 0.65)], 1.42, 0.15)], // Thunderclap
];

// ---- how they go: two seconds, by the way they go (ends.ts), as high as the monster is small ----
const GOES: Record<string, Note[]> = {
  melt: [n(0, 1.2, 'sine', 420, 90, 0.35), ...many(5, (i) => [n(0.5 + i * 0.22, 0.1, 'sine', 260 + i * 40, 620, 0.2)])], crumble: [...hiss(0.1, 0.3, 300, 200, 0.4), ...many(11, (i) => thud(0.45 + i * 0.075, 110 + odd(i) * 130, 0.4))],
  shatter: [n(0, 0.5, 'triangle', 900, 1900, 0.16), ...hiss(0.5, 0.5, 6000, 2500, 0.6), ...many(9, (i) => [n(0.5 + i * 0.07, 0.2, 'sine', 1800 + odd(i) * 2200, 1700, 0.14)])], ash: [...hiss(0, 1.6, 1800, 500, 0.5), ...many(8, (i) => hiss(0.1 + i * 0.16, 0.03, 4500, 3500, 0.35))],
  soul: [n(0.2, 1.6, 'sine', 330, 990, 0.3), n(0.25, 1.6, 'sine', 415, 1245, 0.2), ...hiss(0.2, 1.4, 800, 2200, 0.14)], topple: [n(0.1, 0.8, 'sawtooth', 130, 70, 0.22), ...hiss(0.4, 0.5, 300, 900, 0.25), ...boom(0.95, 105, 0.9)],
  sink: [n(0, 1.5, 'sine', 300, 60, 0.35), ...hiss(0, 1.6, 900, 200, 0.45), ...many(6, (i) => [n(0.7 + i * 0.16, 0.09, 'sine', 240, 620, 0.18)])], pop: [n(0, 0.6, 'sine', 160, 620, 0.3), ...hiss(0.6, 0.12, 2500, 900, 0.8), ...thud(0.6, 260, 0.6), ...many(6, (i) => splat(0.95 + i * 0.09, 320 + odd(i) * 250, 0.2))],
  off: [...many(6, (i) => [n(i * 0.08, 0.05, 'square', 300 + odd(i) * 900, 200, 0.12)]), n(0.5, 0.5, 'sine', 3200, 70, 0.35), ...hiss(0.72, 0.08, 5000, 2500, 0.25)], hole: [n(0.2, 1.2, 'sine', 900, 40, 0.4), n(0.2, 1.2, 'triangle', 600, 45, 0.25), ...hiss(0.2, 1.2, 300, 3000, 0.3), ...boom(1.65, 90, 0.6)],
  away: [...hiss(0.25, 0.3, 700, 2500, 0.4), n(0.3, 1, 'sine', 500, 2600, 0.3), ...run(1.4, 0.07, [2093, 2794], 'sine', 0.3, 0.2)],
};
/** A few notes for a win; a boss gets more of them. */
const won = (boss: boolean): Note[] => run(1.45, 0.1, boss ? [392, 523, 659, 784, 1047, 1319] : [523, 659, 784, 1047], 'square', 0.2, 0.11);
/** `how` is its way of going, `art` its picture. */
export const goesHeard = (how: string, art: number, boss: boolean): Note[] => [...shifted(pitched(GOES[how] ?? GOES.pop!, (boss ? 0.65 : 1) * (0.86 + 0.28 * odd(art))), 0, 1, EVEN[2][art]), ...won(boss)];

/**
 * How much louder or softer each is made, so that no monster shouts over the others: measured, not guessed. In the order
 * of the pictures: basic attacks, special ones, and endings.
 */
const EVEN = [
  [0.58, 2.07, 1.31, 1.64, 0.58, 1.36, 0.94, 1.44, 2.02, 1.5, 1.72, 1.57, 1.37, 0.93, 1.25, 1.16, 0.58, 1.16, 1.28, 2.22, 1.29, 0.93, 2.4, 0.58, 1.6, 1.6, 0.83, 2.21, 1.75, 0.57],
  [2.22, 2.4, 1.54, 1.24, 0.95, 1.23, 1.15, 1.41, 1.55, 1.14, 0.81, 1.7, 2.0, 1.84, 1.32, 1.05, 0.83, 0.75, 1.37, 2.4, 0.94, 2.4, 1.6, 0.86, 1.73, 1.2, 1.28, 0.92, 1.54, 0.99],
  [1.07, 1.18, 0.92, 1.02, 1.01, 2.29, 1.3, 1.08, 1.07, 1.05, 1.02, 1.4, 0.77, 1.94, 0.93, 1.05, 1.31, 0.77, 0.93, 1.18, 1.06, 0.61, 1.06, 1.28, 1.0, 1.98, 1.05, 0.61, 1.08, 0.62],
] as const;
const even = (l: Note[][], k: 0 | 1): Note[][] => l.map((x, i) => shifted(x, 0, 1, EVEN[k][i]));
export const BLOWS_HEARD = even(BLOW_NOTES, 0), DANGERS_HEARD = even(DANGER_NOTES, 1);

// ---- playing them ----
/** Puts the notes of a sound into an audio context, from `start` on. */
export function sing(c: BaseAudioContext, into: AudioNode, l: Note[], start: number, hush: AudioBuffer): void {
  for (const x of l) {
    const t = start + Math.max(0, x.at), end = t + x.dur, g = c.createGain(), loud = Math.min(1, x.v) * (x.thin ? 2.4 * Math.sqrt(x.thin) : 1); /* a narrow hiss lets little through */ g.gain.setValueAtTime(0.0001, t); if (x.peak) g.gain.exponentialRampToValueAtTime(loud, t + x.dur * x.peak); else { g.gain.linearRampToValueAtTime(loud, t + Math.min(0.012, x.dur / 4)); g.gain.setValueAtTime(loud, t + x.dur * 0.25); } g.gain.exponentialRampToValueAtTime(0.0008, end); g.connect(into);
    if (x.wave === 'noise') { const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = hush; s.loop = true; f.type = 'bandpass'; f.Q.value = x.thin ?? 0.9; f.frequency.setValueAtTime(x.from, t); f.frequency.exponentialRampToValueAtTime(x.to, end); s.connect(f).connect(g); s.start(t, (x.from % 97) / 97); s.stop(end + 0.02); }
    else { const s = c.createOscillator(); s.type = x.wave; s.frequency.setValueAtTime(x.from, t); s.frequency.exponentialRampToValueAtTime(x.to, end); s.connect(g); s.start(t); s.stop(end + 0.02); }
  }
}
/** The same hiss every time. */
export function hushOf(c: BaseAudioContext): AudioBuffer { const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); let seed = 7; for (let i = 0; i < d.length; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 2147483647) * 2 - 1; } return b; }
/** Takes the sharp edge off, and evens it out when many sound at once. */
export function deskOf(c: BaseAudioContext): { into: GainNode } { const into = c.createGain(), press = c.createDynamicsCompressor(), last = c.createGain(), dull = c.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = 5000; dull.Q.value = 0.5; last.gain.value = 0.62; /* Never so loud that it crackles */ press.threshold.value = -16; press.ratio.value = 8; press.attack.value = 0.003; press.release.value = 0.16; into.connect(dull).connect(press).connect(last).connect(c.destination); return { into }; }
export type Play = (l: Note[], late?: number, loud?: number) => void;
/**
 * `volume` is asked before every sound; 0 is silence. A browser lets a page sound only after the person clicked or typed
 * in it, so until then nothing is heard, and nothing is kept for later either.
 */
export function createSound(volume: () => number): { play: Play; wake: () => void; stop: () => void } {
  let c: AudioContext | null = null, desk: GainNode, hush: AudioBuffer;
  const wake = (): void => { if (!volume() || typeof AudioContext === 'undefined') return; if (!c) { c = new AudioContext(); desk = deskOf(c).into; hush = hushOf(c); } desk.gain.cancelScheduledValues(c.currentTime); desk.gain.value = volume(); if (c.state === 'suspended') void c.resume().catch(() => { /* not allowed yet */ }); };
  for (const e of ['pointerdown', 'keydown'] as const) document.addEventListener(e, wake, { passive: true });
  return {
    wake,
    play(l, late = 0, loud = 1) { const v = volume(); if (!v || !c || c.state !== 'running' || document.hidden) return; desk.gain.value = v; sing(c, desk, shifted(l, late, 1, loud), c.currentTime + 0.01, hush); },
    /** Cuts off what is still sounding. */
    stop() { if (!c) return; desk.disconnect(); desk = deskOf(c).into; desk.gain.value = volume(); },
  };
}
