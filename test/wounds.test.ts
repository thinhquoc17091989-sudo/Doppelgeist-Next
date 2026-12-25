import { describe, expect, it } from 'vitest';
import { foeAt, type Mood } from '../src/ghosts/hunt/rules';
import { armorClass, ASLEEP_LEAST, blow, BLOW_EVERY, BLOW_MOST, blowOf, comesBack, DANGER_AIM, DANGER_FROM, DANGER_MOST, dangerOdds, DOWN, healthAt, mend, wound, type Life } from '../src/ghosts/hunt/wounds';

const rolls = (...l: number[]) => (): number => l.shift() ?? 0;
/** The part of a long fight a ghost is up, and how often it goes down in an hour. */
function fight(m: number, level: number, armor: number, mood: Mood, working = 1): { up: number; downs: number } {
  let seed = 11; const random = (): number => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const l: Life = { h: 1 }, most = healthAt(level), hours = 60, foe = foeAt(m); let up = 0, downs = 0, since = 0;
  for (let s = 0; s < hours * 3600; s++) { mend(l, 1, mood, working); if (!l.down) up++; if (++since >= BLOW_EVERY + 2) { const bad = random() < dangerOdds(m, foe.boss); since = bad ? -1 : 0; if (!l.down && wound(l, blow(m, foe.boss, armorClass(armor), most, random, bad).damage / most, false)) downs++; } }
  return { up: up / (hours * 3600), downs: downs / hours };
}
/** The monster, and the level and armor a ghost has there at the pace of the game, a calm day and a busy one (pace.test.ts). */
const STAGES: [number, number, number][] = [[4, 0, 1], [11, 4, 2], [12, 8, 2], [17, 7, 2], [24, 11, 3], [26, 17, 3], [35, 22, 4], [48, 18, 5], [50, 29, 5], [65, 24, 5], [69, 37, 5]];

describe('the monster hits back', () => {
  it('rolls a d20 against the armor class', () => {
    expect(blow(0, false, 11, 20, rolls(0.36, 0.5))).toMatchObject({ roll: 8, aim: 3, ok: true, damage: 3 });
    expect(blow(0, false, 12, 20, rolls(0.36, 0.5))).toMatchObject({ ok: false, damage: 0 });
    expect(blow(0, false, 99, 20, rolls(0.99, 0, 0.5))).toMatchObject({ roll: 20, crit: true, damage: 3 }); expect(blow(200, false, 0, 20, rolls(0)).ok).toBe(false);
  });
  it('never takes more than a part of the health at once', () => { for (const m of [0, 50, 200, 1000]) expect(blow(m, true, 10, 20, () => 0.999).damage).toBeLessThanOrEqual(Math.ceil(20 * BLOW_MOST)); });
  it('has a dangerous attack from the first boss on, more often with higher monsters and with bosses', () => {
    for (let m = 0; m < DANGER_FROM; m++) expect(dangerOdds(m, false)).toBe(0);
    expect(dangerOdds(DANGER_FROM, true)).toBeGreaterThan(dangerOdds(DANGER_FROM, false)); expect(dangerOdds(40, false)).toBeGreaterThan(dangerOdds(10, false)); expect(dangerOdds(5000, true)).toBeLessThan(0.3);
  });
  it('makes that attack harder to block and much worse, but never deadly for a ghost with half its health', () => {
    const usual = blow(30, false, 10, 200, () => 0.6), bad = blow(30, false, 10, 200, () => 0.6, true); expect(bad.aim).toBe(usual.aim + DANGER_AIM); expect(bad.damage).toBe(usual.damage * 2);
    for (const m of [5, 50, 200, 1000]) expect(blow(m, true, 10, 20, () => 0.999, true).damage).toBeLessThanOrEqual(Math.ceil(20 * DANGER_MOST)); expect(DANGER_MOST).toBeLessThan(0.5);
  });
  it('grows with the monsters', () => { const l = [0, 25, 50, 100, 200].map((m) => blowOf(m, false).dice); expect([...l].sort((a, b) => a - b)).toEqual(l); expect(blowOf(5, true).dice).toBeGreaterThan(blowOf(5, false).dice); });
});

describe('going down and coming back', () => {
  it('goes down at no health, and comes back whole', () => {
    const l: Life = { h: 0.3 }; expect(wound(l, 0.2, false)).toBe(false); expect(wound(l, 0.2, false)).toBe(true); expect(l).toEqual({ h: 0, down: DOWN }); expect(wound(l, 0.2, false)).toBe(false);
    expect(mend(l, DOWN - 1, 'hangs', 0)).toBe(false); expect(mend(l, 1, 'hangs', 0)).toBe(true); expect(l).toEqual({ h: 1 });
  });
  it('is faster with a working session, and with more of them', () => { expect([DOWN / comesBack('works', 1), DOWN / comesBack('works', 4), DOWN / comesBack('waits'), DOWN / comesBack('hangs')]).toEqual([30, 20, 90, 180]); });
  it('never beats a sleeping ghost', () => { const l: Life = { h: 1 }; for (let i = 0; i < 50; i++) expect(wound(l, 0.35, true)).toBe(false); expect(l.h).toBeCloseTo(ASLEEP_LEAST); const low: Life = { h: 0.05 }; wound(low, 0.3, true); expect(low.h).toBe(0.05); });
});

describe('the balance', () => {
  it('keeps a ghost with a working session up most of the time, at every stage, and beats it now and then', () => { let all = 0; for (const [m, level, armor] of STAGES) { const f = fight(m, level, armor, 'works'); expect(f.up, `monster ${m}`).toBeGreaterThan(0.93); expect(f.downs, `monster ${m}`).toBeLessThan(foeAt(m).boss ? 8 : 6); // A boss is one monster of six
     all += f.downs; } expect(all / STAGES.length).toBeGreaterThan(1); expect(all / STAGES.length).toBeLessThan(4); });
  it('makes waiting cost more than working, and nobody awake the most', () => { for (const [m, level, armor] of STAGES) { const [a, b, c] = (['works', 'waits', 'hangs'] as Mood[]).map((x) => fight(m, level, armor, x).up); expect(a!).toBeGreaterThan(b!); expect(b!).toBeGreaterThan(c!); expect(c!).toBeGreaterThan(0.4); } });
  it('makes better armor worth it', () => { expect(fight(24, 11, 3, 'works').downs).toBeLessThan(fight(24, 11, 0, 'works').downs * 0.7); });
  it.runIf(process.env.SHOW)('shows the numbers', () => { for (const [m, level, armor] of STAGES) console.log(m, level, armor, blowOf(m, foeAt(m).boss), ...(['works', 'waits', 'hangs'] as Mood[]).map((x) => { const f = fight(m, level, armor, x); return `${x} ${Math.round(f.up * 100)}% ${f.downs.toFixed(1)}/h`; })); });
});
