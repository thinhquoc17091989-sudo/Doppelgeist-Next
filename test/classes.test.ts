import { describe, expect, it } from 'vitest';
import { AGAIN, AGAIN_ODDS, aims, ARMS, armOf, CHEER, CLASSES, classOf, HEAL, namesOf, SMITE, SMITES, type Class } from '../src/ghosts/hunt/classes';
import { ARM } from '../src/ghosts/hunt/arms';
import { chance, foeAt, into, perAttack, ROUND, SLOTS, type Mood } from '../src/ghosts/hunt/rules';
import { armorClass, blow, BLOW_EVERY, dangerOdds, healthAt, mend, wound, type Life } from '../src/ghosts/hunt/wounds';

/** The monster, and the level, armor and weapon a ghost has there at the pace of the game, on calm days and on busy ones. */
const STAGES: [number, number, number, number][] = [[4, 1, 1, 1], [11, 4, 2, 2], [12, 5, 2, 2], [17, 8, 3, 3], [24, 11, 3, 4], [35, 14, 4, 4], [50, 17, 4, 4], [65, 20, 4, 5], [85, 25, 5, 6], [100, 28, 5, 6], [130, 35, 5, 6]];
const MOODS: [Mood, number][] = [['works', 1]]; // Without work there is no fight
/** The damage a ghost of a class does over a long fight, alone, with the time it is down counted in and what its class does besides. */
function worth(c: Class, [m, level, armor, weapon]: [number, number, number, number]): number {
  const foe = foeAt(m), most = Math.round(healthAt(level) * c.health), mods = aims(c, { aim: c.power === 'cheer' ? CHEER : 0 }), hit = perAttack({ w: weapon, h: armor, a: armor }, 1, foe.ac, c.damage, mods), lands = chance(weapon, foe.ac, mods.aim); let all = 0;
  for (const [mood, part] of MOODS) {
    let seed = 11, dealt = 0, since = 0, stung = false; const random = (): number => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, l: Life = { h: 1 }, secs = 60 * 3600;
    for (let s = 0; s < secs; s++) { mend(l, 1, mood, 1);
      if (s % ROUND === 0 && !l.down) { dealt += hit * (c.power === 'again' ? 1 + AGAIN_ODDS * AGAIN : 1); if (random() < lands) { if (c.power === 'heal') l.h = Math.min(1, l.h + HEAL); if (stung) { stung = false; if (c.power === 'smite') dealt += (hit / lands) * SMITE; } } }
      if (++since >= BLOW_EVERY + 2) { const bad = random() < dangerOdds(m, foe.boss); since = bad ? -1 : 0; if (!l.down) { const b = blow(m, foe.boss, armorClass(armor) + c.ac, most, random, bad); stung = !wound(l, b.damage / most) && (b.ok || stung); } } }
    all += (part * dealt * ROUND) / secs;
  }
  return all;
}

describe('the classes', () => {
  it('name every piece of every row', () => { for (const c of CLASSES) for (const a of c.arms) for (const [slot, , , costs] of SLOTS) { const l = namesOf(c, a, slot); expect(l).toHaveLength(costs.length); expect(new Set(l).size).toBe(l.length); } });
  it('have three weapons each that nobody else has', () => { const all = CLASSES.flatMap((c) => c.arms); expect(all).toHaveLength(24); expect(new Set(all).size).toBe(24); expect(Object.keys(ARMS).sort()).toEqual([...all].sort()); });
  it('fall back to a weapon of their own', () => { const mage = classOf('mage')!; expect(armOf(mage, 'staff')).toBe('staff'); expect(armOf(mage, 'axe')).toBe('wand'); expect(armOf(mage)).toBe('wand'); expect(classOf('druid')).toBeUndefined(); expect(classOf(undefined)).toBeUndefined(); });
  it('strike within their attack, and end where they began', () => { for (const a of Object.values(ARM)) { expect(a.hits.length).toBeGreaterThan(0); expect(a.hits.at(-1)!).toBeLessThan(a.time); const e = a.pose(a.time); expect(Math.abs(e.far)).toBeLessThan(0.02); expect(Math.abs(e.up)).toBeLessThan(1); expect(Math.abs(Math.sin(e.turn))).toBeLessThan(0.05); } });
  it('give the powers they say', () => {
    const by = (k: string): Class => classOf(k)!; expect(CLASSES.flatMap((c) => (c.power ? [c.power] : [])).sort()).toEqual(['again', 'cheer', 'heal', 'luck', 'smite']);
    expect(aims(by('rogue'), {}).critFrom).toBe(19); expect(aims(by('rogue'), { critFrom: 19 }).critFrom).toBe(18); expect(aims(by('ranger'), { aim: 2 }).aim).toBe(3); expect(aims(by('fighter'), {}).critFrom ?? 20).toBe(20);
  });
  it('count a smite as often as it comes', () => {
    const pal = classOf('paladin')!, plain: Class = { ...pal, power: undefined }, share = STAGES.map((s) => (worth(pal, s) / worth(plain, s) - 1) / SMITE), mid = share.reduce((a, b) => a + b, 0) / share.length;
    if (process.env.SHOW) console.log('smites', mid.toFixed(3), share.map((v) => v.toFixed(2)).join(' ')); expect(Math.abs(mid - SMITES)).toBeLessThan(0.04);
  });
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
