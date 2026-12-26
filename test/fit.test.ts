import { describe, expect, it } from 'vitest';
import { able, CALM, FIT, fitting, onward, settle, type March, type Pace } from '../src/ghosts/hunt/fit';
import { foeAt, longer, ROUND, roundLength } from '../src/ghosts/hunt/rules';

/** A group that does this much damage a second. */
const does = (dps: number): Pace => (m) => foeAt(m).hp / dps;
const FAR = 12, need = foeAt(FAR).hp / FIT, strong = does(need * 1.2), weak = does(need / 3), best = strong;
const start = (hp = 700): March => ({ m: FAR, hp });
/** The weak ones after ten minutes in front of the farthest monster. */
const moved = (hp = 700): March => { const g = start(hp); settle(g, 1, weak, best); expect(settle(g, 1 + CALM, weak, best)).toBe('easier'); return g; };

describe('which monster the ghosts that are awake fight', () => {
  it('leaves the farthest monster to those who are strong enough, alone or together', () => {
    const g = start(); expect([settle(g, 0, strong, best), g]).toEqual([null, start()]);
    const three = does(need / 3 * 3.1); expect(settle(g, 0, three, best)).toBe(null); expect(g.m).toBe(FAR);
  });
  it('changes to the hardest that fits only after ten minutes, and keeps the health of the farthest', () => {
    const g = start(); expect([settle(g, 5, weak, best), settle(g, 5 + CALM - 1, weak, best), g.m]).toEqual([null, null, FAR]);
    expect(settle(g, 5 + CALM, weak, best)).toBe('easier'); expect(g.far).toEqual({ m: FAR, hp: 700 }); expect(g.hp).toBe(foeAt(g.m).hp);
    expect(weak(g.m)).toBeLessThanOrEqual(FIT); for (let m = g.m + 1; m < FAR; m++) expect(weak(m)).toBeGreaterThan(FIT);
  });
  it('starts the ten minutes again when a strong ghost was awake in between', () => {
    const g = start(); settle(g, 1, weak, best); settle(g, CALM / 2, strong, best); expect(settle(g, CALM + 5, weak, best)).toBe(null); expect(g.m).toBe(FAR);
  });
  it('goes back to the farthest at once, with the health it had left', () => {
    const g = moved(321); expect(settle(g, CALM + 2, strong, best)).toBe('far'); expect(g).toEqual({ m: FAR, hp: 321 });
  });
  it('changes at once when the monster in front is beaten', () => {
    const g = start(0); onward(g, weak, best); expect(g.far).toEqual({ m: FAR + 1, hp: foeAt(FAR + 1).hp }); expect(weak(g.m)).toBeLessThanOrEqual(FIT);
  });
  it('never lets a weaker group pass the farthest, and gives it more than one monster to fight', () => {
    for (const w of [weak, does(need / 1.6), does(0.0001)]) { const g = start(); settle(g, 1, w, best); settle(g, 1 + CALM, w, best); const seen = new Set<number>(); for (let i = 0; i < 30; i++) { onward(g, w, best); seen.add(g.m); expect(g.m).toBeLessThan(FAR); expect(g.far).toEqual({ m: FAR, hp: 700 }); } if (w !== does(0.0001) && w(1) <= FIT) expect(seen.size).toBeGreaterThan(1); }
    const g = moved(); for (let i = 0; i < 30; i++) onward(g, null, best); expect(g.m).toBe(FAR - 1); // nobody awake
  });
  it('goes on to new monsters with the strongest ghost, however long they take', () => {
    const slow = does(need / 10), g = start(0); expect(able(FAR, slow, slow)).toBe(true); onward(g, slow, slow); expect(g).toEqual({ m: FAR + 1, hp: foeAt(FAR + 1).hp });
    expect(fitting(0, slow)).toBe(0); const first: March = { m: 0, hp: 5 }; settle(first, 1, does(1e-6), best); expect(settle(first, 1 + CALM, does(1e-6), best)).toBe(null); expect(first.far).toBeUndefined();
  });
  it('never fights slower with one more ghost', () => {
    for (let n = 1; n < 9; n++) expect(longer(n) / roundLength(n)).toBeCloseTo(1 / ROUND);
  });
});
