/**
 * Which Commit Strike comes next. The commits of one project strike together, however many there are, and after a strike
 * the project's next one lets the fight go on for a while, during which further commits join it. No drawing here.
 */
/** Seconds from the start of one strike of a project to its next. */
export const REST = 10;
/** Up to so many commits a strike grows; after that only its number does. */
export const MOST = 5;
export type Batch = { key: string; text: string; ns: number[] };
/** Puts a commit to those of its project that wait. The newest gives the text. */
export function join(waiting: Batch[], c: { key: string; text: string; n: number }): void {
  const b = waiting.find((x) => x.key === c.key); if (!b) { waiting.push({ key: c.key, text: c.text, ns: [c.n] }); return; }
  if (b.ns.includes(c.n)) return; b.ns.push(c.n); if (c.n === Math.max(...b.ns)) b.text = c.text; b.ns.sort((x, y) => x - y);
}
/** Takes out the first that may strike at `now`. `last` is when each project struck last. */
export function nextUp(waiting: Batch[], last: Map<string, number>, now: number): Batch | undefined {
  const i = waiting.findIndex((b) => now - (last.get(b.key) ?? -Infinity) >= REST); return i < 0 ? undefined : waiting.splice(i, 1)[0];
}
/** How much larger a strike of `n` commits is, from 0 to 4. */
export const more = (n: number): number => Math.min(MOST, Math.max(1, n)) - 1;
