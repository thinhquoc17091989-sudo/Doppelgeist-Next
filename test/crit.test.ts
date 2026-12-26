import { describe, expect, it } from 'vitest';
import type { Ctx } from '../src/ghosts/hunt/brush';
import { ARMS, type ArmKey } from '../src/ghosts/hunt/classes';
import { CRIT, CRITS, dusk, painOf } from '../src/ghosts/hunt/crit';

const KEYS = Object.keys(ARMS) as ArmKey[], SIZES = [{ x: 480, y: 330, tall: 129, w: 640, h: 360, small: false }, { x: 560, y: 150, tall: 86, w: 700, h: 180, small: true }];
/** A page that only writes down what is painted on it. */
function paint(arm: ArmKey, k: number, at = SIZES[0]!): { boxes: number[][]; alpha: number } {
  const boxes: number[][] = [], g = { globalAlpha: 1, fillStyle: '', fillRect: (...b: number[]) => { boxes.push(b); } };
  CRITS[arm].draw(g as unknown as Ctx, { k, ...at, from: [250, 250], tint: ['#123456', '#654321'], calm: false }); return { boxes, alpha: g.globalAlpha };
}
describe('the finishing moves', () => {
  it('are one for every kind of weapon, each its own', () => { expect(Object.keys(CRITS).sort()).toEqual([...KEYS].sort()); expect(new Set(KEYS.map((a) => CRITS[a].name)).size).toBe(KEYS.length); expect(new Set(KEYS.map((a) => JSON.stringify(paint(a, 0.3).boxes))).size).toBe(KEYS.length); });
  it.each(KEYS)('%s paints whole numbers at any moment, on both sizes, and hides nothing behind it', (arm) => {
    for (const at of SIZES) for (let k = 0; k <= CRIT; k += 0.02) { const { boxes, alpha } = paint(arm, k, at); expect(alpha).toBe(1); expect(boxes.flat().every(Number.isFinite)).toBe(true); expect(boxes.length).toBeLessThan(30_000); }
  });
  it.each(KEYS)('%s lets the monster go as it was', (arm) => {
    const p = painOf(arm, CRIT, false); for (const n of [p.wide, p.tall]) expect(Math.abs(n - 1)).toBeLessThan(0.03); for (const n of [p.dx, p.dy, p.split, (p.cut ?? 0) * 10, (p.lean ?? 0) * 20]) expect(Math.abs(n)).toBeLessThan(1.5); expect(p.lit).toBe(false);
    expect(CRITS[arm].hit).toBeLessThan(CRIT - 0.45); const calm = painOf(arm, CRITS[arm].hit + 0.03, true); expect([calm.dx, calm.lit]).toEqual([0, false]);
  });
  it.each(KEYS)('%s brings its ghost back to its place', (arm) => { const h = CRITS[arm].hero; if (!h) return; for (let k = 0; k <= CRIT; k += 0.02) for (const v of Object.values(h(k))) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true); const e = h(CRIT); expect(Math.abs(e.x ?? 0)).toBeLessThan(2); expect(Math.abs(e.up ?? 0)).toBeLessThan(2); expect(e.see ?? 1).toBeGreaterThan(0.95); });
  it('get dark and light again', () => { expect([dusk(0), dusk(CRIT)]).toEqual([0, 0]); expect(dusk(0.5)).toBeGreaterThan(0.3); });
});
