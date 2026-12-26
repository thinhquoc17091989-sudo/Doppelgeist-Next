/**
 * The feats of the Hunt, after Dungeons & Dragons: six of them by level 19, so that each ghost is another one. Some need an
 * earlier one. A stance changes how a ghost attacks and one is on at a time; the others are always on.
 */
import type { Mods } from './rules';

export type FeatKey = 'power' | 'cleave' | 'focus' | 'crit' | 'flurry' | 'flurry2' | 'lucky' | 'sneak' | 'watch' | 'treasure' | 'study' | 'inspire' | 'tough' | 'parry' | 'riposte';
export type Feat = { key: FeatKey; name: string; col: string; text: string; needs?: FeatKey; stance?: { strikes: number; aim: number; part: number } };

export const FEATS: Feat[] = [
  { key: 'power', col: 'Power', name: 'Power Attack', text: '−3 to hit, damage ×1.5.', stance: { strikes: 1, aim: -3, part: 1.5 } },
  { key: 'cleave', col: 'Power', name: 'Cleave', needs: 'power', text: 'Damage left over after a kill hits the next monster, and a monster below half health takes 30% more.' },
  { key: 'tough', col: 'Power', name: 'Tough', text: '+15% health.' },
  { key: 'focus', col: 'Aim', name: 'Weapon Focus', text: '+1 to hit.' },
  { key: 'crit', col: 'Aim', name: 'Improved Critical', needs: 'focus', text: 'A 19 is a critical too, and criticals hit half again as hard.' },
  { key: 'parry', col: 'Aim', name: 'Parry', text: 'The first hit from each new monster does no damage.' },
  { key: 'flurry', col: 'Speed', name: 'Flurry Attack', text: 'Two attacks a turn, each −2 to hit and 75% damage.', stance: { strikes: 2, aim: -2, part: 0.75 } },
  { key: 'flurry2', col: 'Speed', name: 'Improved Flurry', needs: 'flurry', text: 'Three attacks a turn, each −3 to hit and 60% damage.', stance: { strikes: 3, aim: -3, part: 0.6 } },
  { key: 'riposte', col: 'Speed', name: 'Riposte', text: 'One hit in four that it takes is answered with a free attack.' },
  { key: 'lucky', col: 'Trick', name: 'Lucky', text: 'A roll of 1 or 2 is rolled again.' },
  { key: 'sneak', col: 'Trick', name: 'Sneak Attack', needs: 'lucky', text: '+1d6 when another ghost hit just before.' },
  { key: 'watch', col: 'Spirit', name: 'Night Watch', text: 'Back at work after it waited or rested, it hits 25% harder for five minutes.' },
  { key: 'treasure', col: 'Spirit', name: 'Treasure Hunter', text: '+30% gold from its hits.' },
  { key: 'study', col: 'Spirit', name: 'Quick Study', text: '+20% XP from the work in its sessions.' },
  { key: 'inspire', col: 'Spirit', name: 'Inspire', text: 'Every other ghost in the fight gets +1 to hit.' },
];
export const COLUMNS = ['Power', 'Aim', 'Speed', 'Trick', 'Spirit'];
export const feat = (key: string): Feat | undefined => FEATS.find((f) => f.key === key);

/** What a ghost has learned: the feats, the stance it is in, and how often it took Epic Prowess. */
export type Build = { feats?: string[]; stance?: string; epic?: number };
/** From level 20 on every fourth level brings Epic Prowess: damage, without end. */
export const EPIC_GAIN = 0.1;
export const TREASURE_GAIN = 0.3, SNEAK_DICE = 1, CLEAVE_GAIN = 0.3, TOUGH_GAIN = 0.15, RIPOSTE_ODDS = 0.25;

export const has = (b: Build, key: FeatKey): boolean => !!b.feats?.includes(key);
/** The levels that bring a feat, as in Dungeons & Dragons. */
export const FEAT_LEVELS = [1, 4, 8, 12, 16, 19], EPIC_FROM = 20, EPIC_EVERY = 4;
export const featSlots = (level: number): number => FEAT_LEVELS.filter((n) => level >= n).length;
export const epicSlots = (level: number): number => Math.max(0, Math.floor((level - EPIC_FROM) / EPIC_EVERY));
export const nextEpicLevel = (level: number): number => EPIC_FROM + EPIC_EVERY * (epicSlots(level) + 1);
/** The next level that brings a feat; none after the last. */
export const nextFeatLevel = (level: number): number | undefined => FEAT_LEVELS.find((n) => n > level);
/** Feats the level allows that are not picked yet. */
export const toPick = (b: Build, level: number): number => Math.max(0, featSlots(level) - (b.feats?.length ?? 0));
export const epicToPick = (b: Build, level: number): number => Math.max(0, epicSlots(level) - (b.epic ?? 0));
export const canTake = (b: Build, key: FeatKey): boolean => { const f = feat(key)!; return !has(b, key) && (!f.needs || has(b, f.needs)); };
/** What it costs to forget a feat or a look, so that another can be chosen. */
export const swapCost = (level: number): number => Math.max(100, 20 * level * level);
/** The learned feat that needs this one, which therefore has to stay. */
export const holds = (b: Build, key: FeatKey): Feat | undefined => FEATS.find((f) => f.needs === key && has(b, f.key));
/** Forgets a feat. False when it is not learned, or another needs it. */
export function forget(b: Build, key: FeatKey): boolean {
  if (!has(b, key) || holds(b, key)) return false;
  b.feats = b.feats!.filter((k) => k !== key); if (b.stance === key) delete b.stance; return true;
}
export const epicTimes = (b: Build): number => 1 + EPIC_GAIN * (b.epic ?? 0);
export const stanceOf = (b: Build): Feat | undefined => { const f = b.stance ? feat(b.stance) : undefined; return f?.stance && has(b, f.key) ? f : undefined; };

/** How a ghost attacks on its turn: how often, how much of its damage each time, and what changes the roll. */
export function fighting(b: Build, inspired: boolean): { strikes: number; part: number; mods: Mods } {
  const s = stanceOf(b)?.stance ?? { strikes: 1, aim: 0, part: 1 };
  return { strikes: s.strikes, part: s.part, mods: { aim: s.aim + (has(b, 'focus') ? 1 : 0) + (inspired ? 1 : 0), critFrom: has(b, 'crit') ? 19 : 20, critTimes: has(b, 'crit') ? 1.5 : 1, lucky: has(b, 'lucky') } };
}
