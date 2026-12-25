import { describe, expect, it } from 'vitest';
import { ARMS, armOf, CLASSES, classOf, namesOf, type Class } from '../src/ghosts/hunt/classes';
import { ARM } from '../src/ghosts/hunt/arms';
import { foeAt, into, perAttack, SLOTS, type Mood } from '../src/ghosts/hunt/rules';
import { armorClass, blow, BLOW_EVERY, dangerOdds, healthAt, mend, wound, type Life } from '../src/ghosts/hunt/wounds';

/** The monster, and the level, armor and weapon a ghost has there at the pace of the game, on calm days and on busy ones. */
const STAGES: [number, number, number, number][] = [[4, 0, 1, 1], [11, 4, 2, 2], [12, 8, 2, 3], [17, 7, 2, 3], [24, 11, 3, 4], [26, 17, 3, 4], [35, 22, 4, 5], [48, 18, 5, 5], [50, 29, 5, 5], [65, 24, 5, 6], [69, 37, 5, 6]];
const MOODS: [Mood, number][] = [['works', 0.6], ['waits', 0.3], ['hangs', 0.1]];
/** The damage a ghost of a class does over a long fight, with the time it is down counted in. */
function worth(c: Class, [m, level, armor, weapon]: [number, number, number, number]): number {
  const foe = foeAt(m), most = Math.round(healthAt(level) * c.health), hit = perAttack({ w: weapon, h: armor, a: armor }, 1, foe.ac, c.damage, { aim: c.aim }); let all = 0;
  for (const [mood, part] of MOODS) {
    let seed = 11, up = 0, since = 0; const random = (): number => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, l: Life = { h: 1 }, secs = 60 * 3600;
    for (let s = 0; s < secs; s++) { mend(l, 1, mood, 1); if (!l.down) up++; if (++since >= BLOW_EVERY + 2) { const bad = random() < dangerOdds(m, foe.boss); since = bad ? -1 : 0; if (!l.down) wound(l, blow(m, foe.boss, armorClass(armor) + c.ac, most, random, bad).damage / most, false); } }
    all += part * (up / secs) * hit;
  }
  return all;
}

describe('the classes', () => {
  it('name every piece of every row', () => { for (const c of CLASSES) for (const a of c.arms) for (const [slot, , , costs] of SLOTS) { const l = namesOf(c, a, slot); expect(l).toHaveLength(costs.length); expect(new Set(l).size).toBe(l.length); } });
  it('have three weapons each that nobody else has', () => { const all = CLASSES.flatMap((c) => c.arms); expect(all).toHaveLength(9); expect(new Set(all).size).toBe(9); expect(Object.keys(ARMS).sort()).toEqual([...all].sort()); });
  it('fall back to a weapon of their own', () => { const mage = classOf('mage')!; expect(armOf(mage, 'staff')).toBe('staff'); expect(armOf(mage, 'axe')).toBe('wand'); expect(armOf(mage)).toBe('wand'); expect(classOf('bard')).toBeUndefined(); expect(classOf(undefined)).toBeUndefined(); });
  it('strike within their attack, and end where they began', () => { for (const a of Object.values(ARM)) { expect(a.hits.length).toBeGreaterThan(0); expect(a.hits.at(-1)!).toBeLessThan(a.time); const e = a.pose(a.time); expect(Math.abs(e.far)).toBeLessThan(0.02); expect(Math.abs(e.up)).toBeLessThan(1); expect(Math.abs(Math.sin(e.turn))).toBeLessThan(0.05); } });
  it('are about equally strong', () => {
    const l = STAGES.map((s) => CLASSES.map((c) => worth(c, s))), rel = l.map((r) => { const mid = r.reduce((a, b) => a + b, 0) / r.length; return r.map((v) => v / mid); });
    if (process.env.SHOW) for (const [i, r] of rel.entries()) console.log(STAGES[i]!.join(' '), r.map((v) => v.toFixed(3)).join('  '));
    for (const r of rel) for (const v of r) { expect(v).toBeGreaterThan(0.93); expect(v).toBeLessThan(1.07); }
    for (let k = 0; k < CLASSES.length; k++) expect(Math.abs(rel.reduce((n, r) => n + r[k]!, 0) / rel.length - 1)).toBeLessThan(0.02);
  });
});

describe('a game read again from the file', () => {
  it('keeps the gear objects an open panel holds on to', () => {
    const none = { w: 0, h: 0, a: 0 }, held = { a: { ...none, own: { ...none }, cls: 'mage' }, b: { ...none, w: 2, own: { ...none, w: 2 } } }, { a, b } = held;
    const l = into<typeof a | typeof b>(held, { a: { w: 3, h: 0, a: 1, own: { w: 3, h: 0, a: 1 } }, c: { ...none, own: { ...none } } });
    expect(l.a).toBe(a); expect(a).toEqual({ w: 3, h: 0, a: 1, own: { w: 3, h: 0, a: 1 } }); expect(l.b).toBe(b); expect(b).toEqual({ ...none, own: none }); expect(Object.keys(l).sort()).toEqual(['a', 'b', 'c']);
  });
});
