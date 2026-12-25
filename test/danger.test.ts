import { describe, expect, it } from 'vitest';
import { DANGERS, gloom, rear, SPENT, WIND } from '../src/ghosts/hunt/danger';
import { foeAt } from '../src/ghosts/hunt/rules';

describe('the dangerous attacks', () => {
  it('gives every monster one of its own', () => {
    const arts = new Set(Array.from({ length: 400 }, (_, m) => foeAt(m).art)); for (const a of arts) expect(DANGERS[a], `monster ${a}`).toBeDefined();
    expect(DANGERS).toHaveLength(arts.size); expect(new Set(DANGERS.map((d) => d.name)).size).toBe(DANGERS.length); expect(new Set(DANGERS.map((d) => d.draw.toString())).size).toBe(DANGERS.length);
  });
  it('lands on every ghost after the monster reared up, and before it is over', () => { for (const d of DANGERS) for (const far of [0, 0.25, 0.5, 0.75, 1]) { expect(d.at(far), d.name).toBeGreaterThanOrEqual(WIND); expect(d.at(far), d.name).toBeLessThan(SPENT - 0.3); } });
  it('starts and ends with the monster as it was and the field in full light', () => { for (const k of [0, SPENT]) { const [w, h, up] = rear(k, 130); expect(w).toBeCloseTo(1, 1); expect(h).toBeCloseTo(1, 1); expect(Math.abs(up)).toBeLessThan(2); expect(gloom(k)).toBeCloseTo(0, 1); } });
});
