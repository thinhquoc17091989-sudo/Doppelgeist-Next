/**
 * Which monster the ghosts that are awake fight. The farthest one belongs to those who are strong enough for it; for weaker
 * ones it waits with the health it had left, and they fight the hardest that they beat in about a quarter of an hour of work.
 */
import { foeAt } from './rules';

/** Seconds of work a monster that fits may take. */
export const FIT = 15 * 60;
/** Somewhat weaker than the strongest ghost, or somewhat slower than what fits, is no reason to change. */
export const EASY = 1.5;
/** For this long the awake ones may be too weak before the monster changes: people go from one project to the other all day. */
export const CALM = 10 * 60_000;
/** `far` is the farthest monster, while an easier one is fought. `hard` is since when the one in front is too hard. */
export type March = { m: number; hp: number; far?: { m: number; hp: number }; hard?: number };
/** Seconds a group needs for monster `m` with all its sessions at work. */
export type Pace = (m: number) => number;

/** Whether the ghosts awake can take on the farthest monster: it fits them, or they do about as well as the strongest ghost would alone. */
export const able = (far: number, awake: Pace, strongest: Pace): boolean => awake(far) <= Math.max(FIT, EASY * strongest(far));
/** The hardest monster before the farthest that fits them. */
export function fitting(far: number, awake: Pace): number { for (let m = far - 1; m > 0; m--) if (awake(m) <= FIT) return m; return 0; }

const go = (g: March, m: number): void => { g.m = m; g.hp = foeAt(m).hp; delete g.hard; };
/** Looks whether the monster in front is still the right one. Says where it went: back to the farthest, or to an easier one. */
export function settle(g: March, now: number, awake: Pace, strongest: Pace): 'far' | 'easier' | null {
  const far = g.far?.m ?? g.m;
  if (able(far, awake, strongest)) { delete g.hard; if (!g.far) return null; g.m = far; g.hp = g.far.hp; delete g.far; return 'far'; }
  if (g.far && awake(g.m) <= FIT * EASY) { delete g.hard; return null; }
  g.hard ??= now; if (now - g.hard < CALM) return null;
  const m = fitting(far, awake); if (m === g.m) return null;
  g.far ??= { m: g.m, hp: g.hp }; go(g, m); return 'easier';
}
/** The monster in front is beaten: who comes next. Short of the farthest they go up to the hardest that fits, and then around the last three. */
export function onward(g: March, awake: Pace | null, strongest: Pace): void {
  if (!g.far) { go(g, g.m + 1); if (!awake || able(g.m, awake, strongest)) return; g.far = { m: g.m, hp: g.hp }; go(g, fitting(g.far.m, awake)); return; }
  if (!awake) { go(g, Math.min(g.m + 1, g.far.m - 1)); return; }
  const top = fitting(g.far.m, awake); let m = g.m + 1; while (m < top && awake(m) > FIT) m++;
  go(g, m <= top ? m : Math.max(0, top - 2));
}
/**
 * A game kept when monsters had less health goes on with the same monster and the same share of it. `full` is what the
 * monster in front had then. Returns whether something changed.
 */
export function rebalanced(g: March & { full?: number }): boolean {
  const now = foeAt(g.m).hp, was = g.full; if (!was || was === now) return false; const more = now / was;
  g.hp = Math.max(1, Math.min(now, Math.round(g.hp * more))); g.full = now; if (g.far) g.far.hp = Math.max(1, Math.min(foeAt(g.far.m).hp, Math.round(g.far.hp * more))); return true;
}
