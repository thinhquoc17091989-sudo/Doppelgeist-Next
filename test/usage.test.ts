/** The limits of the plan, in the panel of the model and the mode. */
import { expect, it } from 'vitest';
import { resolve } from 'node:path';
// @ts-expect-error plain JavaScript without types
import { limitsOf, usageOf } from '../dev/skills.mjs';
import { read, when } from '../src/ghosts/usage.ts';

const H = 3600000, now = new Date(2026, 0, 3, 7, 30).getTime(), five = (used: number, gone: number) => read({ name: '5 hours', used, ends: now + (5 - gone) * H, long: 5 * H }, now);
it('asks Claude Code itself, and once for all chats', async () => {
  expect((await usageOf({ claude: [null] })).hint).toMatch(/not found/); expect((await usageOf({ claude: [process.execPath, '-e', '0', '--'] })).hint).toMatch(/\/usage/);
  const claude = [process.execPath, resolve('test/fake-claude.mjs')], a = await usageOf({ claude }); expect(a.limits).toMatchObject([{ name: '5 hours', used: 42, ends: Date.UTC(2026, 0, 1, 5), long: 5 * H }, { name: 'Week', used: 21 }, { name: 'Week, Opus', used: 7, ends: null }]); expect(await usageOf({ claude: [null] })).toBe(a);
});
it('finds no limits in an answer without them', () => { for (const x of [undefined, {}, { rate_limits: null }, { rate_limits: { limits: [null, { kind: 'session' }, { kind: 'toString', percent: 1 }] } }]) expect(limitsOf(x)).toEqual([]); });
it('says when a limit runs out before it starts again', () => {
  expect(five(42, 1.5)).toEqual({ gone: 0.3, level: 'early', text: 'Runs out about 9:34', next: 'Starts again 11:00' });
  expect(five(18, 2.5)).toMatchObject({ level: 'ok', text: 'Lasts at this pace' }); expect(five(93, 4.9)).toMatchObject({ level: 'full', text: 'Lasts at this pace' }); expect(five(100, 3)).toMatchObject({ level: 'full', text: 'Used up' });
});
it('does not guess from the first minutes, nor from an old answer', () => { expect(five(9, 0.2)).toMatchObject({ level: 'ok', text: '' }); expect(five(0, 1).level).toBe('ok'); expect(five(80, 5.1)).toMatchObject({ level: 'ok', text: 'Has started again', gone: null }); expect(read({ name: 'x', used: 5, ends: null, long: H }, now)).toMatchObject({ gone: null, text: '' }); });
it('names the day when it is not today', () => { expect(when(now, now)).toBe('7:30'); expect(when(now + 72 * H, now)).toBe('Tue 7:30'); });
