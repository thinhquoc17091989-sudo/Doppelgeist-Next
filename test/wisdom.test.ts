import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
// @ts-expect-error plain JS module
import { DAY_MOST, give, proven, readWise, weekOf } from '../dev/wisdom.mjs';
// @ts-expect-error plain JS module
import { countWork, earnWisdom, readHunt, saveGame } from '../dev/hunt.mjs';
// @ts-expect-error plain JS module
import { reqAct } from '../dev/req-page.mjs';
import { canForge, NEED, SLOTS, WISE } from '../src/ghosts/hunt/rules';

let home = '', folder = '', file = '', dir = ''; const DAY = 864e5, NOON = new Date(2026, 11, 23, 12).getTime(); // A Wednesday
beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'wisdom-')); folder = join(home, 'shop'); file = join(home, 'hunt.json'); dir = join(home, 'mine'); mkdirSync(join(folder, 'test'), { recursive: true }); });
afterEach(() => rmSync(home, { recursive: true, force: true }));
const state = (): { wise: ReturnType<typeof readWise>; log: { n: number }[] } => ({ wise: readWise(null), log: [] });
const reqs = (...l: string[]): void => writeFileSync(join(folder, 'requirements.md'), ['# Requirements', '', '<!-- doppelgeist:requirements -->', '', '## Paying', '', ...l].join('\n'));
const tools = (): object[] => [{ key: 'shop', folder, sessions: [] }], act = (what: string, b: object, now = NOON): Promise<{ hint?: string }> => reqAct(what, { key: 'shop', id: 'R1', ...b }, { tools: tools(), dir, hunt: { file, now } });

describe('giving Wisdom', () => {
  it('counts each thing once, and no more than a day allows', () => {
    const s = state(); expect(give(s, { key: 'a', what: 'agree', about: 'R1 x' }, NOON).wise).toBe(1); expect(give(s, { key: 'a', what: 'decide', about: 'R2 y' }, NOON + 1)).toBeNull(); expect(give(s, { key: 'a', what: 'nothing' }, NOON)).toBeNull();
    for (let k = 0; k < 5; k++) give(s, { key: 'a', what: 'proven', about: `R${k}` }, NOON); expect(s.wise.today).toBe(DAY_MOST); expect(s.wise.all).toBe(DAY_MOST);
    expect(give(s, { key: 'b', what: 'agree' }, NOON).wise).toBe(0); expect(give(s, { key: 'a', what: 'agree' }, NOON + DAY).wise).toBe(1); expect(s.wise.today).toBe(1); expect(give(s, { key: 'a', what: 'proven', about: 'R0' }, NOON + DAY)).toBeNull();
  });
  it('counts a design once a week, and looking at it again too', () => {
    const s = state(), ok = (what: string, now: number): boolean => !!give(s, { key: 'a', what, about: String(now) }, now);
    expect([ok('approve', NOON), ok('approve', NOON + 1), ok('approve', NOON + 7 * DAY)]).toEqual([true, false, true]);
    expect([ok('confirm', NOON), ok('confirm', NOON + DAY), ok('confirm', NOON + 7 * DAY)]).toEqual([true, false, true]); expect(weekOf(new Date(2026, 11, 27, 23).getTime())).toBe('2026-12-21');
  });
  it('is kept beside the game, and a page cannot change it', () => {
    expect(earnWisdom({ key: 'shop', what: 'approve', text: 'Shop' }, { file, now: NOON }).wise).toBe(2); expect(saveGame({ money: 1, spent: 2, wise: { all: 99 } }, { file, now: NOON })).toBeNull();
    expect(readHunt(file).wise.all).toBe(2); expect(countWork({ tools: [], home, file, now: NOON, after: 0 })).toMatchObject({ wise: { all: 2, today: 2, most: DAY_MOST }, events: [{ what: 'wise', wise: 2, text: 'Shop' }] }); expect(countWork({ tools: [], home, file, now: NOON + DAY }).wise.today).toBe(0);
  });
});

describe('requirements', () => {
  it('give Wisdom for the word of the person, yes or no', async () => {
    reqs('### R1 Late', 'Ten minutes are free.', '- State: draft'); await act('agree', { now: 'Something else.' }); expect(readHunt(file).wise.all).toBe(0);
    await act('agree', { now: 'Ten minutes are free.' }); expect(readHunt(file).wise.all).toBe(1); await act('agree', { now: 'Ten minutes are free.' }); expect(readHunt(file).wise.all).toBe(1);
    const more = (l: string): void => writeFileSync(join(folder, 'requirements.md'), `${readFileSync(join(folder, 'requirements.md'), 'utf8')}\n- Proposed: ${l}\n`);
    more('Five minutes are free.'); await act('keep', {}); expect(readHunt(file).wise.all).toBe(1); // The same day
    more('Six minutes are free.'); await act('keep', {}, NOON + DAY); expect(readHunt(file).wise.all).toBe(2);
    more('Twenty minutes are free.'); await act('agree', { now: 'Twenty minutes are free.' }, NOON + 2 * DAY); expect(readHunt(file).wise.all).toBe(3); expect(readFileSync(join(folder, 'requirements.md'), 'utf8')).toContain('Twenty minutes are free.');
  });
  it('give it when all checks pass, but not for what was there before', () => {
    const s = state(), look = (): unknown[] | null => proven(s, tools(), { dir, now: NOON, force: true }), late = (ok: boolean): string[] => ['### R1 Late', 'Ten minutes are free.', `- [${ok ? 'x' : ' '}] 9 minutes cost nothing (\`test/late.test.ts\`)`], old = ['### R2 Old', 'Works for long.', '- [x] It does (`test/old.test.ts`)'];
    writeFileSync(join(folder, 'test/old.test.ts'), ''); reqs(...late(false), ...old); expect(look()).toEqual([]); expect(s.wise.all).toBe(0);
    reqs(...late(true), ...old); expect(look()).toBeNull(); expect(s.wise.all).toBe(0); // Ticked, but there is no such test
    writeFileSync(join(folder, 'test/late.test.ts'), ''); expect(look()).toMatchObject([{ what: 'wise', way: 'proven', text: 'Late', wise: 2 }]); expect(look()).toBeNull();
    reqs(...late(false), ...old); look(); reqs(...late(true), ...old); look(); expect(s.wise.all).toBe(2); // Taking the tick away and back earns nothing
  });
});

describe('the shop', () => {
  it('asks for Wisdom in the top tiers only, more in each', () => { for (const [slot, , , costs] of SLOTS) { const l = WISE[slot]; expect(l).toHaveLength(costs.length + 1); expect(l.slice(0, 4)).toEqual([0, 0, 0, 0]); for (let i = 5; i < l.length; i++) expect(l[i]!).toBeGreaterThan(l[i - 1]!); } });
  it('lets a ghost forge on while it has no Wisdom', () => { expect(canForge(3, NEED[4]!)).toBe(false); expect(canForge(3, NEED[4]!, WISE.w[4]!)).toBe(false); expect(canForge(3, NEED[4]!, 0)).toBe(true); expect(canForge(0, 50, 0)).toBe(false); });
});
