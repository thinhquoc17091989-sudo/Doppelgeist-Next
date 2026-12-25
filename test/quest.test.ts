import { describe, expect, it } from 'vitest';
// @ts-expect-error plain JavaScript without types
import { CRYSTAL } from '../dev/hunt.mjs';
import { adds, beaten, begin, belongs, carry, charm, CHARMS, daysOf, LATE, open, SIZES, weak, wear, type Found } from '../src/ghosts/hunt/quest';

/** Gives these numbers in turn. */
const rolls = (...l: number[]) => (): number => l.shift() ?? 0;

describe('a quest', () => {
  it('starts with the health of its size, and the same words bring the same boss', () => {
    const a = begin('  Ship   it ', 1, 18, 5), b = begin('Ship it', 1, 18, 9);
    expect(a).toMatchObject({ name: 'Ship it', hp: 80, max: 80, commits: 0, since: 5 }); expect(a.art).toBeLessThan(18); for (const w of ['Ship it', 'Release version 0.4 of the extension', 'a', 'Fix the login']) expect(begin(w, 0, 18, 0).hue).toBeGreaterThanOrEqual(0); expect([a.art, a.hue]).toEqual([b.art, b.hue]);
  });
  it('is worn down by commits and checks, but never finished by them', () => {
    const q = begin('Ship it', 0, 18, 0); wear(q, 'commit'); expect(q.hp).toBe(20); wear(q, 'test', 2); expect(q.hp).toBe(14); expect(weak(q)).toBe(false);
    for (let i = 0; i < 9; i++) wear(q, 'commit'); expect(q.hp).toBe(1.5); expect(weak(q)).toBe(true); expect([q.commits, q.checks]).toEqual([10, 2]);
    expect(weak({ ...q, chest: 1 })).toBe(false);
  });
  it('still counts a commit that is seen just after it was finished', () => {
    const q = begin('Ship it', 0, 18, 100); q.chest = 1000; expect([belongs(q, 50), belongs(q, 500), belongs(q, 1000 + LATE - 1), belongs(q, 1000 + LATE)]).toEqual([false, true, true, false]);
    wear(q, 'commit'); expect([q.commits, q.hp]).toEqual([1, 30]);
  });
  it('counts the days it was worked on', () => {
    const at = (d: number, h: number): number => new Date(2026, 11, d, h).getTime();
    expect([daysOf(at(1, 9), at(1, 17)), daysOf(at(1, 23), at(2, 1)), daysOf(at(1, 9), at(5, 9))]).toEqual([1, 2, 5]);
  });
});

describe('the chest', () => {
  it('has odds that add up, and gives a rank by the size', () => {
    for (const s of SIZES) expect(s.odds.reduce((a, b) => a + b)).toBe(100);
    expect([0, 0.59, 0.61, 0.91, 0.93, 0.999].map((n) => open(0, {}, 0, rolls(n, 0.5)).rank)).toEqual([0, 0, 1, 1, 2, 2]);
    expect(open(2, {}, 0, rolls(0.99, 0.5)).rank).toBe(3);
  });
  it('is one rank better with a Skeleton Key, and never above the best', () => {
    expect(open(0, {}, 10, rolls(0, 0.05)).rank).toBe(1); expect(open(0, {}, 10, rolls(0, 0.5)).rank).toBe(0); expect(open(2, {}, 100, rolls(0.99, 0)).rank).toBe(3);
  });
  it('gives a charm that is new at its rank, until all are found', () => {
    const found: Found = Object.fromEntries(CHARMS.slice(1).map((c) => [c.key, 0]));
    for (const n of [0, 0.5, 0.99]) expect(open(0, found, 0, rolls(0, 0.9, n))).toMatchObject({ charm: CHARMS[0]!.key, fresh: true });
    expect(open(0, { ...found, [CHARMS[0]!.key]: 0 }, 0, rolls(0, 0.9, 0.5)).fresh).toBe(false);
  });
});

describe('charms', () => {
  it('are carried by one ghost at a time', () => {
    const gear: Record<string, { charm?: string }> = { a: { charm: 'coin' }, b: {} }; carry(gear, 'b', 'coin'); expect(gear).toEqual({ a: {}, b: { charm: 'coin' } }); carry(gear, 'b', undefined); expect(gear.b).toEqual({});
  });
  it('help only the ghost that carries them', () => { expect([adds('coin', { coin: 2 }, 'coin'), adds('coin', { coin: 2 }, 'key'), adds(undefined, { coin: 2 }, 'coin'), adds('coin', {}, 'coin')]).toEqual([35, 0, 0, 0]); });
  it('mean the same to the server', () => expect(CRYSTAL).toEqual(charm('crystal')!.by));
});

it('says how often each monster was beaten', () => { expect([beaten(0, 0, 18), beaten(0, 1, 18), beaten(1, 1, 18), beaten(0, 19, 18), beaten(1, 19, 18)]).toEqual([0, 1, 0, 2, 1]); });
