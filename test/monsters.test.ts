import { describe, expect, it } from 'vitest';
import { BLOWS, KINDS, lasts, type Scene } from '../src/ghosts/hunt/blows';
import type { Ctx, P } from '../src/ghosts/hunt/brush';
import { DANGERS, drawDanger, SPENT } from '../src/ghosts/hunt/danger';
import { drawEnd, ENDS, FALLEN, GOINGS } from '../src/ghosts/hunt/ends';
import { rebalanced } from '../src/ghosts/hunt/fit';
import { foeAt, MONSTERS } from '../src/ghosts/hunt/rules';

const PLACES: P[] = [[70, 268], [185, 258], [300, 268], [128, 334], [250, 334]], field = (n: number, wide = false): Scene => ({ x: 490, y: 298, tall: 129, to: PLACES.slice(0, n), left: wide ? -300 : 0, w: wide ? 1000 : 640 });
/** Takes every stroke, and complains about one that has no place. */
function paper(): { g: Ctx; strokes: () => number } {
  let n = 0; const check = (...l: unknown[]): void => { n++; for (const v of l) if (typeof v === 'number' && !Number.isFinite(v)) throw new Error('a stroke without a place'); };
  return { g: new Proxy({} as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : k === 'drawImage' ? (_: unknown, ...l: number[]) => check(...l) : check), set: (o, k, v) => { o[k as string] = v; return true; } }) as unknown as Ctx, strokes: () => n };
}

describe('every monster', () => {
  it('has a blow, a dangerous attack and an ending', () => {
    expect([BLOWS.length, DANGERS.length, GOINGS.length]).toEqual([MONSTERS, MONSTERS, MONSTERS]); for (const l of [BLOWS.map((b) => b.name), DANGERS.map((d) => d.name), GOINGS.map((e) => e.say)]) expect(new Set(l).size).toBe(MONSTERS);
    for (const b of BLOWS) expect(KINDS[b.kind], b.name).toBeDefined(); for (const e of GOINGS) expect(ENDS[e.how], e.say).toBeDefined();
  });
  it('reaches every ghost before its blow is over, however many there are', () => {
    for (const b of BLOWS) for (const n of [1, 3, 5]) for (const wide of [false, true]) { const o = field(n, wide); for (const [x] of o.to) { const at = KINDS[b.kind]!.at(x, o); expect(at, b.name).toBeGreaterThan(0.3); expect(at, b.name).toBeLessThan(lasts(b) - 0.2); } }
  });
  it('stands where it stood before and after its blow', () => { for (const b of BLOWS) for (const t of [0, lasts(b)]) { const p = KINDS[b.kind]!.pose(t, field(3)); expect(Math.abs(p.x) + Math.abs(p.y), b.name).toBeLessThan(3); expect(p.w, b.name).toBeCloseTo(1, 1); expect(p.h, b.name).toBeCloseTo(1, 1); } });
  it('draws all of it, in the strip too', () => {
    for (let art = 0; art < MONSTERS; art++) { const b = BLOWS[art]!, { g, strokes } = paper(); for (let t = 0; t <= SPENT; t += 0.1) { if (t < lasts(b)) KINDS[b.kind]!.draw(g, t, field(3), b.c); for (const small of [false, true]) drawDanger(g, DANGERS[art]!, { k: t, x: 490, y: 298, s: 3, to: PLACES.slice(0, 3), w: 640, h: 360, small }); } expect(strokes(), b.name).toBeGreaterThan(100); }
  });
  it('is gone when its ending is over', () => {
    const plain = { width: 144, height: 129, getContext: () => paper().g } as unknown as HTMLCanvasElement, was = globalThis.document; (globalThis as { document: unknown }).document = { createElement: () => ({ ...plain }) };
    try { for (let art = 0; art < MONSTERS; art++) { const { g, strokes } = paper(); for (let t = 0; t < FALLEN; t += 0.1) drawEnd(g, art, plain, 490, 298, t); expect(strokes(), GOINGS[art]!.say).toBeGreaterThan(20); } } finally { (globalThis as { document: unknown }).document = was; }
  });
});

describe('a game from before the slower climb', () => {
  it('goes on with the same monster and the same share of its health', () => {
    const g = { m: 13, hp: 1193, full: 2386, far: { m: 15, hp: 2000 } }; expect(rebalanced(g)).toBe(true); expect(g.m).toBe(13); expect(g.hp / foeAt(13).hp).toBeCloseTo(0.5, 2); expect(g.far.hp).toBeGreaterThan(2000); expect(g.far.hp).toBeLessThanOrEqual(foeAt(15).hp); expect(rebalanced(g)).toBe(false);
  });
  it('is left alone when it is new or up to date', () => { const g = { m: 0, hp: 9 }; expect(rebalanced(g)).toBe(false); expect(g.hp).toBe(9); });
  it('never has more than all of it', () => { const g = { m: 12, hp: 9999, full: 1682 }; rebalanced(g); expect(g.hp).toBe(foeAt(12).hp); });
});
