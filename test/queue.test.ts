import { describe, expect, it } from 'vitest';
import { join, more, nextUp, REST, type Batch } from '../src/ghosts/hunt/queue';
import { OVER } from '../src/ghosts/hunt/strike';

/** The strikes of commits that come at [second, project]: when each begins, whose it is, and of how many commits. */
function play(at: [number, string][]): [number, string, number][] {
  const waiting: Batch[] = [], last = new Map<string, number>(), out: [number, string, number][] = []; let free = 0;
  for (let t = 0, i = 0; t < 200; t += 0.5) {
    for (; i < at.length && at[i]![0] <= t; i++) join(waiting, { key: at[i]![1], text: `c${i}`, n: i + 1 });
    if (t < free) continue; const b = nextUp(waiting, last, t); if (b) { last.set(b.key, t); out.push([t, b.key, b.ns.length]); free = t + OVER; }
  }
  return out;
}
const many = (n: number, gap: number, key = 'bikes'): [number, string][] => Array.from({ length: n }, (_, i) => [i * gap, key]);

describe('several commits', () => {
  it('strike together when they come together, and one alone as before', () => { expect(play(many(5, 0))).toEqual([[0, 'bikes', 5]]); expect(play(many(1, 0))).toEqual([[0, 'bikes', 1]]); });
  it('that come one after another collect while the fight goes on', () => {
    expect(play(many(5, 2))).toEqual([[0, 'bikes', 1], [REST, 'bikes', 4]]); const l = play(many(30, 2)); expect(l.reduce((n, x) => n + x[2], 0)).toBe(30); expect(l.length * OVER).toBeLessThan(l.at(-1)![0] * 0.45);
  });
  it('strike once for each project, without a pause between two projects', () => { const l = play([[0, 'bikes'], [0, 'weather'], [0, 'bikes']]); expect(l.map((x) => x.slice(1))).toEqual([['bikes', 2], ['weather', 1]]); expect(l[1]![0]).toBeLessThan(REST); });
  it('count once each, and the newest gives the text', () => { const w: Batch[] = []; for (const [n, text] of [[2, 'b'], [3, 'c'], [1, 'a'], [3, 'c']] as [number, string][]) join(w, { key: 'bikes', text, n }); expect(w).toEqual([{ key: 'bikes', text: 'c', ns: [1, 2, 3] }]); });
  it('grow a strike up to five', () => { expect([1, 2, 5, 12].map(more)).toEqual([0, 1, 4, 4]); });
});
