import { describe, expect, it } from 'vitest';
import { FEATS, featSlots, fighting, RIPOSTE_ODDS, TOUGH_GAIN } from '../src/ghosts/hunt/feats';
import { forgetLook, GROUPS, learn, LOOKS, looksToPick, lookSlots, nextLookLevel, shows, STYLES, type Shown } from '../src/ghosts/hunt/looks';
import { entering, ENTERS, striking, winning, WON } from '../src/ghosts/hunt/looks-art';
import { foeAt, ROUND } from '../src/ghosts/hunt/rules';
import { armorClass, blow, BLOW_EVERY, dangerOdds, healthAt, mend, wound, type Life } from '../src/ghosts/hunt/wounds';

describe('the feats that are only seen', () => {
  it('have names, texts and groups of their own, and all six kinds of falling weapon twice', () => {
    expect(LOOKS).toHaveLength(28); expect(new Set(LOOKS.map((l) => l.key)).size).toBe(28); expect(new Set([...LOOKS, ...FEATS].map((l) => l.name)).size).toBe(28 + FEATS.length);
    for (const g of Object.keys(GROUPS)) expect(LOOKS.filter((l) => l.group === g).length).toBeGreaterThanOrEqual(3); for (const g of ['crit', 'commit']) expect(LOOKS.filter((l) => l.group === g && l.style).map((l) => l.style)).toEqual(STYLES.map((s) => s[0]));
  });
  it('come at every level up to 20 that brings no feat of strength: half of them', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(lookSlots)).toEqual([0, 0, 1, 2, 2, 3, 4]); for (let n = 1; n <= 20; n++) expect(featSlots(n) + lookSlots(n)).toBe(n); expect(lookSlots(500)).toBe(LOOKS.length / 2); expect([1, 2, 3, 7].map(nextLookLevel)).toEqual([2, 3, 5, 9]);
  });
  it('are learned once each, shown at once, and one of a group at a time', () => {
    const b: Shown = {}; expect(learn(b, 'flame', 1)).toBe(false); expect(learn(b, 'flame', 4)).toBe(true); expect(learn(b, 'flame', 4)).toBe(false); expect(learn(b, 'nothing', 4)).toBe(false); expect(looksToPick(b, 4)).toBe(1); expect(shows(b, 'weapon')?.key).toBe('flame');
    expect(learn(b, 'frost', 4)).toBe(true); expect(shows(b, 'weapon')?.key).toBe('frost'); expect(learn(b, 'fire', 4)).toBe(false); expect(shows({ looks: [], shows: { weapon: 'frost' } }, 'weapon')).toBeUndefined(); expect(shows({ looks: ['frost'], shows: { aura: 'frost' } }, 'aura')).toBeUndefined();
  });
  it('can be forgotten, and then another one learned', () => { const b: Shown = {}; learn(b, 'flame', 2); expect(learn(b, 'frost', 2)).toBe(false); expect(forgetLook(b, 'frost')).toBe(false); expect(forgetLook(b, 'flame')).toBe(true); expect(b).toEqual({ looks: [], shows: {} }); expect(learn(b, 'frost', 2)).toBe(true); });
  it('never change how a ghost attacks', () => { expect(fighting({ feats: ['focus'], ...{ looks: LOOKS.map((l) => l.key) } }, false)).toEqual(fighting({ feats: ['focus'] }, false)); });
  it('bring the ghost back to its place', () => {
    for (const k of ['meteor', 'mist', 'thunder']) expect(entering(k, ENTERS)).toMatchObject({ see: 1, grow: 1, flip: false }); for (const k of ['dance', 'works', 'banner']) expect(Math.abs(winning(k, WON, 300, 1).dx)).toBeLessThan(1);
    expect(striking('phoenix', 0, 300, 10, false)).toBeNull(); expect(striking('giant', 0.94, 300, 10, false)).toMatchObject({ grow: 1 }); expect(Math.abs(striking('giant', 0.94, 300, 10, false)!.dx)).toBeLessThan(1);
  });
});

/** A long fight of one ghost with a session at work: the part it is up, how often it goes down in an hour, and its ripostes a turn. */
function fight([m, level, armor]: [number, number, number], tough: number, parry: boolean): { up: number; downs: number; ripostes: number } {
  let seed = 11, up = 0, downs = 0, since = 0, back = 0, first = parry; const random = (): number => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, most = Math.round(healthAt(level) * tough), foe = foeAt(m), l: Life = { h: 1 }, secs = 80 * 3600;
  for (let s = 0; s < secs; s++) {
    if (parry && s % 240 === 0) first = true; mend(l, 1, 'works', 1); if (!l.down) up++;
    if (++since >= BLOW_EVERY + 2) { const bad = random() < dangerOdds(m, foe.boss); since = bad ? -1 : 0; const b = blow(m, foe.boss, armorClass(armor), most, random, bad); if (l.down || !b.ok) continue; if (first) { first = false; continue; } if (wound(l, b.damage / most)) downs++; else back += RIPOSTE_ODDS; }
  }
  return { up: up / secs, downs: downs / (secs / 3600), ripostes: back / (up / ROUND) };
}
const STAGES: [number, number, number][] = [[11, 4, 2], [17, 8, 3], [35, 14, 4], [50, 17, 4], [85, 25, 5], [130, 35, 5]];
describe('the feats for a ghost that is hit', () => {
  const rows = STAGES.map((s) => ({ bare: fight(s, 1, false), tough: fight(s, 1 + TOUGH_GAIN, false), parry: fight(s, 1, true) })), mean = (f: (r: (typeof rows)[number]) => number): number => rows.reduce((n, r) => n + f(r), 0) / rows.length;
  it('make it go down less often, and do not make it safe', () => {
    if (process.env.SHOW) for (const [i, r] of rows.entries()) console.log(STAGES[i], ...[r.bare, r.tough, r.parry].map((v) => `${v.downs.toFixed(2)}/h ${(v.up * 100).toFixed(1)}%`), `riposte +${(r.bare.ripostes * 100).toFixed(1)}%`);
    for (const k of ['tough', 'parry'] as const) { const part = mean((r) => r[k].downs) / mean((r) => r.bare.downs); expect(part, k).toBeLessThan(0.85); expect(part, k).toBeGreaterThan(0.2); }
  });
  it('answer a hit now and then: worth a few percent, less than a feat for attacking', () => { const more = mean((r) => r.bare.ripostes); expect(more).toBeGreaterThan(0.02); expect(more).toBeLessThan(0.08); });
});
