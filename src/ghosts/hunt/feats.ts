/**
 * The feats of the Hunt, after Dungeons & Dragons: one at level 1, then one every third level. Some need an
 * earlier one. A stance changes how a ghost attacks and one is on at a time; the others are always on.
 */
import type { Mods } from './rules';

export type FeatKey = 'power' | 'cleave' | 'focus' | 'crit' | 'flurry' | 'flurry2' | 'lucky' | 'sneak' | 'watch' | 'treasure' | 'study' | 'inspire';
export type Feat = { key: FeatKey; name: string; col: string; text: string; needs?: FeatKey; stance?: { strikes: number; aim: number; part: number } };

export const FEATS: Feat[] = [
  { key: 'power', col: 'Power', name: 'Power Attack', text: '−3 to hit, damage ×1.5.', stance: { strikes: 1, aim: -3, part: 1.5 } },
  { key: 'cleave', col: 'Power', name: 'Cleave', needs: 'power', text: 'Damage left over after a kill hits the next monster, and a monster below half health takes 30% more.' },
  { key: 'focus', col: 'Aim', name: 'Weapon Focus', text: '+1 to hit.' },
  { key: 'crit', col: 'Aim', name: 'Improved Critical', needs: 'focus', text: 'A 19 is a critical too, and criticals hit half again as hard.' },
  { key: 'flurry', col: 'Speed', name: 'Flurry Attack', text: 'Two attacks a turn, each −2 to hit and 75% damage.', stance: { strikes: 2, aim: -2, part: 0.75 } },
  { key: 'flurry2', col: 'Speed', name: 'Improved Flurry', needs: 'flurry', text: 'Three attacks a turn, each −3 to hit and 60% damage.', stance: { strikes: 3, aim: -3, part: 0.6 } },
  { key: 'lucky', col: 'Trick', name: 'Lucky', text: 'A roll of 1 or 2 is rolled again.' },
  { key: 'sneak', col: 'Trick', name: 'Sneak Attack', needs: 'lucky', text: '+1d6 when another ghost hit just before.' },
  { key: 'watch', col: 'Spirit', name: 'Night Watch', text: 'While it waits for you or barely hangs on, it hits twice as hard.' },
  { key: 'treasure', col: 'Spirit', name: 'Treasure Hunter', text: '+30% gold from its hits.' },
  { key: 'study', col: 'Spirit', name: 'Quick Study', text: '+20% XP from the work in its sessions.' },
  { key: 'inspire', col: 'Spirit', name: 'Inspire', text: 'Every other ghost in the fight gets +1 to hit.' },
];
export const COLUMNS = ['Power', 'Aim', 'Speed', 'Trick', 'Spirit'];
export const feat = (key: string): Feat | undefined => FEATS.find((f) => f.key === key);

/** What a ghost has learned: the feats, the stance it is in, and how often it took Epic Prowess. */
export type Build = { feats?: string[]; stance?: string; epic?: number };
/** When every feat is learned, a further one is Epic Prowess: damage, as often as wanted. */
export const EPIC_GAIN = 0.1;
export const TREASURE_GAIN = 0.3, SNEAK_DICE = 1, CLEAVE_GAIN = 0.3;

export const has = (b: Build, key: FeatKey): boolean => !!b.feats?.includes(key);
export const featSlots = (level: number): number => (level < 1 ? 0 : 1 + Math.floor(level / 3));
export const nextFeatLevel = (level: number): number => (level < 1 ? 1 : (Math.floor(level / 3) + 1) * 3);
/** Feats the level allows that are not picked yet. */
export const toPick = (b: Build, level: number): number => Math.max(0, featSlots(level) - (b.feats?.length ?? 0) - (b.epic ?? 0));
export const canTake = (b: Build, key: FeatKey): boolean => { const f = feat(key)!; return !has(b, key) && (!f.needs || has(b, f.needs)); };
export const allLearned = (b: Build): boolean => FEATS.every((f) => has(b, f.key));
export const epicTimes = (b: Build): number => 1 + EPIC_GAIN * (b.epic ?? 0);
export const stanceOf = (b: Build): Feat | undefined => { const f = b.stance ? feat(b.stance) : undefined; return f?.stance && has(b, f.key) ? f : undefined; };

/** How a ghost attacks on its turn: how often, how much of its damage each time, and what changes the roll. */
export function fighting(b: Build, inspired: boolean): { strikes: number; part: number; mods: Mods } {
  const s = stanceOf(b)?.stance ?? { strikes: 1, aim: 0, part: 1 };
  return { strikes: s.strikes, part: s.part, mods: { aim: s.aim + (has(b, 'focus') ? 1 : 0) + (inspired ? 1 : 0), critFrom: has(b, 'crit') ? 19 : 20, critTimes: has(b, 'crit') ? 1.5 : 1, lucky: has(b, 'lucky') } };
}
