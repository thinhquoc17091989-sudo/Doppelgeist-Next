import { describe, expect, it } from 'vitest';
import { ARM } from '../src/ghosts/hunt/arms';
import { BLOWS, lasts } from '../src/ghosts/hunt/blows';
import { CRIT, CRITS } from '../src/ghosts/hunt/crit';
import { FALLEN, GOINGS } from '../src/ghosts/hunt/ends';
import { MONSTERS } from '../src/ghosts/hunt/rules';
import { BLOCK, BLOWS_HEARD, DANGERS_HEARD, DOWN, FIST, goesHeard, HURT, MISS, POWERS_HEARD, shifted, STRIKE, tiered, WEAPONS, type Note } from '../src/ghosts/hunt/sound';

const end = (l: Note[]): number => Math.max(...l.map((n) => n.at + n.dur)), keys = Object.keys(WEAPONS) as (keyof typeof WEAPONS)[], goings = GOINGS.map((g, i) => goesHeard(g.how, i, i % 6 === 5));
const all: [string, Note[]][] = [...keys.flatMap((k) => (['swing', 'hit', 'crit'] as const).flatMap((w) => [1, 6].map((n): [string, Note[]] => [`${k} ${w}`, tiered(WEAPONS[k][w], n)]))), ...Object.entries(FIST), ['miss', MISS], ['strike', STRIKE], ['hurt', HURT], ['block', BLOCK], ['down', DOWN], ...Object.entries(POWERS_HEARD), ...BLOWS_HEARD.map((l, i): [string, Note[]] => [`blow ${i}`, l]), ...DANGERS_HEARD.map((l, i): [string, Note[]] => [`danger ${i}`, l]), ...goings.map((l, i): [string, Note[]] => [`going ${i}`, l])];

describe('the sounds of the fight', () => {
  it('are there for every weapon and every monster, each its own', () => {
    expect(keys.sort()).toEqual(Object.keys(ARM).sort()); expect([BLOWS_HEARD.length, DANGERS_HEARD.length, goings.length]).toEqual([MONSTERS, MONSTERS, MONSTERS]);
    for (const l of [BLOWS_HEARD, DANGERS_HEARD, goings, keys.map((k) => WEAPONS[k].swing), keys.map((k) => WEAPONS[k].hit), keys.map((k) => WEAPONS[k].crit)]) expect(new Set(l.map((x) => JSON.stringify(x))).size).toBe(l.length);
  });
  it('have only notes that can be played and heard', () => { for (const [name, l] of all) { if (!name.startsWith('sword hit')) expect(l.length, name).toBeGreaterThan(0); expect(l.length, name).toBeLessThan(80); for (const n of l) { expect(n.at, name).toBeGreaterThanOrEqual(0); expect(n.dur, name).toBeGreaterThan(0.02); expect(n.v, name).toBeGreaterThan(0.02); expect(n.v, name).toBeLessThanOrEqual(1); for (const f of [n.from, n.to]) { expect(f, name).toBeGreaterThan(20); expect(f, name).toBeLessThan(12_000); } } } });
  it('are over about when their picture is', () => {
    for (const k of keys) { expect(end(WEAPONS[k].swing), k).toBeLessThan(ARM[k].time); expect(Math.min(...WEAPONS[k].swing.map((n) => n.at)), k).toBeLessThan(ARM[k].hits[0]!); expect(end(WEAPONS[k].crit), k).toBeGreaterThan(CRITS[k].hit); expect(end(WEAPONS[k].crit), k).toBeLessThan(CRIT + 0.2); }
    BLOWS_HEARD.forEach((l, i) => expect(end(l), BLOWS[i]!.name).toBeLessThan(lasts(BLOWS[i]!) + 0.2)); DANGERS_HEARD.forEach((l, i) => expect(end(l), String(i)).toBeLessThan(3)); goings.forEach((l, i) => expect(end(l), String(i)).toBeLessThan(FALLEN + 0.6));
  });
  it('have no tone that is too high for the ear', () => { for (const [name, l] of all) for (const n of l) expect(Math.max(n.from, n.to), name).toBeLessThan(n.thin ? 6500 : n.wave === 'noise' ? 4500 : 1500); });
  it('strike when the critical does', () => { for (const k of keys) expect(WEAPONS[k].crit.some((n) => Math.abs((n.peak ? n.at + n.dur : n.at) - CRITS[k].hit) < 0.05 && n.v >= 0.2), k).toBe(true); });
  it('leave the sword slim: only thin swishes, and the swing ends where it lands', () => { const w = WEAPONS.sword; for (const n of [...w.swing, ...w.hit, ...w.crit]) { expect(n.wave).toBe('noise'); expect(n.thin).toBeGreaterThan(2); expect(Math.min(n.from, n.to)).toBeGreaterThan(1000); } expect(end(w.swing)).toBeCloseTo(ARM.sword.hits[0]!, 1); });
  it('go faster when the attack does', () => { const [a] = shifted([{ at: 1, dur: 0.4, wave: 'sine', from: 100, to: 50, v: 0.5 }], 0.5, 2, 0.5); expect(a).toMatchObject({ at: 1, dur: 0.2, v: 0.25, from: 100 }); });
});
