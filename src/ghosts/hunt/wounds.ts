/**
 * The monster hits back: now and then it strikes every ghost on the field at once, with one d20 for each against its
 * armor class. A ghost without health is down until it is resurrected; a working session makes both healing and
 * coming back faster. No drawing here.
 */
import type { Mood } from './rules';

/** Seconds of fighting between two blows of the monster. */
export const BLOW_EVERY = 18;
/** What an armor tier adds to the armor class. */
export const ARMOR = [0, 1, 2, 4, 5, 7];
export const armorClass = (armor: number): number => 10 + (ARMOR[armor] ?? 0);
export const healthAt = (level: number): number => 20 + 5 * level;

/** The level a ghost usually has when it meets monster `m` (test/wounds.test.ts holds it against the pace of the game). */
export const usual = (m: number): number => 0.4 * m;
/** How hard monster `m` hits: what it adds to the roll, and its d6. The dice follow the usual level. */
export function blowOf(m: number, boss: boolean): { aim: number; dice: number } {
  return { aim: 3 + Math.min(4, Math.floor(m / 12)), dice: Math.max(1, Math.round((0.14 * healthAt(usual(m))) / 3.5)) + (boss ? 1 : 0) };
}
/** No blow takes more than this part of a ghost's health, so a new tool among old ones is not beaten at once. */
export const BLOW_MOST = 0.15;
/**
 * From the first boss on a monster has a dangerous attack as well (danger.ts): it comes now and then, more often with
 * higher monsters and most with bosses, is harder to block, and may take up to 40% of a ghost's health.
 */
export const DANGER_FROM = 5, DANGER_MOST = 0.4, DANGER_AIM = 2;
export const dangerOdds = (m: number, boss: boolean): number => (m < DANGER_FROM ? 0 : Math.min(0.18, 0.08 + 0.002 * m) + (boss ? 0.08 : 0));
/** `h` is the part of its health a ghost has left. While it is down, `down` is how far it is from coming back, in seconds without any session awake. */
export type Life = { h: number; down?: number };
export type Blow = { roll: number; aim: number; ac: number; ok: boolean; crit: boolean; damage: number };
export function blow(m: number, boss: boolean, ac: number, most: number, random: () => number = Math.random, danger = false): Blow {
  const { aim: usually, dice: few } = blowOf(m, boss), aim = usually + (danger ? DANGER_AIM : 0), dice = few * (danger ? 2 : 1), roll = 1 + Math.floor(random() * 20), ok = roll === 20 || (roll > 1 && roll + aim >= ac), crit = roll === 20;
  let sum = 0; if (ok) for (let k = 0; k < dice * (crit ? 2 : 1); k++) sum += 1 + Math.floor(random() * 6);
  return { roll, aim, ac, ok, crit, damage: Math.min(sum, Math.ceil(most * (danger ? DANGER_MOST : BLOW_MOST))) };
}

/** How long a ghost is down when no session is awake. */
export const DOWN = 180;
/** How much faster than that it comes back: a working session six times, one that waits for you twice. */
export const comesBack = (mood: Mood, working = 1): number => ({ works: 6 * Math.min(1.5, 0.75 + 0.25 * working), waits: 2, hangs: 1, sleeps: 1 })[mood];
/** The part of its health a ghost gets back a second. */
export const heals = (mood: Mood, working = 1): number => ({ works: 0.0045 * Math.min(1.5, 0.75 + 0.25 * working), waits: 0.0016, hangs: 0.0012, sleeps: 0.0012 })[mood];
/** What every ghost still up gets back when a monster is beaten. */
export const REST = 0.2;
/** A sleeping ghost ducks: it takes half, and is never beaten. */
export const ASLEEP_LEAST = 0.1;

/** Takes a hit. True when the ghost goes down with it. */
export function wound(l: Life, part: number, asleep: boolean): boolean {
  if (l.down) return false; l.h = asleep ? Math.max(Math.min(l.h, ASLEEP_LEAST), l.h - part / 2) : Math.max(0, l.h - part);
  if (l.h > 0.001) return false; l.h = 0; l.down = DOWN; return true;
}
/** Lets time pass. True when the ghost comes back with it, with all its health. */
export function mend(l: Life, seconds: number, mood: Mood, working: number): boolean {
  if (!l.down) { l.h = Math.min(1, l.h + seconds * heals(mood, working)); return false; }
  l.down -= seconds * comesBack(mood, working); if (l.down > 0) return false; delete l.down; l.h = 1; return true;
}
