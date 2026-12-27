/**
 * A hunted quest is a fight of its own: the ghost of its tool against the boss. Which of the two fights has the main
 * scene, and where each stands. No drawing here.
 */
import type { Quest } from './quest';

export const DUELS = 2;
/** The tools whose quest is on the field, the oldest hunt first; one that only waits to have its chest opened comes after. */
export function hunters(keys: string[], quests: Record<string, Quest> | undefined): string[] {
  return keys.filter((k) => quests?.[k]).sort((a, b) => Number(!!quests![a]!.chest) - Number(!!quests![b]!.chest) || quests![a]!.since - quests![b]!.since).slice(0, DUELS);
}
/** The usual fight has the main scene whenever something happens in it; a quest only when nothing does. */
export type Busy = { working: boolean; falling: boolean; struck: boolean; blown: boolean; preview: boolean };
export const questLeads = (hunts: number, b: Busy): boolean => hunts > 0 && !b.working && !b.falling && !b.struck && !b.blown && !b.preview;

export type Point = [number, number];
/** Where the ghost and its boss stand in the main scene, and how large the boss is. */
export type Duel = { ghost: Point; boss: Point; size: number };
export const duelPlaces = (n: number): Duel[] => (n > 1 ? [{ ghost: [96, 318], boss: [232, 298], size: 2 }, { ghost: [372, 318], boss: [512, 298], size: 2 }] : [{ ghost: [250, 306], boss: [478, 298], size: 3 }]);
/** The far corner: the middle of the ground a fight stands on there, and how small it is drawn. */
export const FAR = { x: 522, y: 90, s: 0.36 };
/** How a fight whose middle is `cx` is drawn `k` of the way, 0 to 1, from the main scene to the far corner. */
export function placed(k: number, cx: number): { s: number; dx: number; dy: number; at: (p: Point) => Point } {
  const e = k * k * (3 - 2 * k), s = 1 - (1 - FAR.s) * e, dx = cx + (FAR.x - cx) * e - cx * s, dy = 300 + (FAR.y - 300) * e - 300 * s;
  return { s, dx, dy, at: ([x, y]) => [dx + x * s, dy + y * s] };
}
