import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
// @ts-expect-error plain JS module
import { ghostsApi } from '../dev/ghosts.mjs';
// @ts-expect-error plain JS module
import { readHunt } from '../dev/hunt.mjs';
// @ts-expect-error plain JS module
import { keepRule, ruleFile, wordsIn } from '../dev/rules.mjs';
import type { Review } from '../src/ghosts/review';

const HINT = 'Use the cache we already have', at = (s: number): string => new Date(Date.parse('2026-12-20T10:00:00Z') + s * 1000).toISOString(); let home = '', folder = '', n = 0;
beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'rules-')); folder = join(home, 'shop'); for (const d of [folder, join(home, 'projects', 'shop'), join(home, 'sessions')]) mkdirSync(d, { recursive: true }); });
afterEach(() => rmSync(home, { recursive: true, force: true }));
type Row = Record<string, unknown>;
const you = (s: number, text: string): Row => ({ type: 'user', timestamp: at(s), cwd: folder, message: { content: text } });
const edit = (s: number, f: string): Row[] => { const id = `c${n++}`; return [{ type: 'assistant', timestamp: at(s), message: { content: [{ type: 'tool_use', id, name: 'Edit', input: { file_path: join(folder, f), old_string: 'a', new_string: 'b' } }] } }, { type: 'user', timestamp: at(s + 1), message: { content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }] } }]; };

describe('the result of a session', () => {
  const ID = 'aaaaaaaa-1', hunt = (): string => join(home, 'hunt.json'), wise = (): string => { const w = readHunt(hunt()).wise; return `${w.all} ${w.last.map((l: { way: string }) => l.way).join()}`; };
  const put = (rows: Row[]): void => { writeFileSync(join(home, 'projects', 'shop', `${ID}.jsonl`), `${rows.map((r) => JSON.stringify(r)).join('\n')}\n`); writeFileSync(join(home, 'sessions', '1.json'), JSON.stringify({ pid: process.pid, sessionId: ID, cwd: folder, status: 'idle', statusUpdatedAt: Date.now() + n++ })); };
  const call = async (url: string, body?: object): Promise<Record<string, unknown>> => { let out = {}; await ghostsApi({ url: `/api/ghosts/${url}`, method: body ? 'POST' : 'GET', headers: { host: '127.0.0.1:1' } }, { root: '', readBody: async () => JSON.stringify(body), send: (_: number, b: object) => { out = b; }, res: null, options: { home, file: join(home, 'ghosts.json'), alive: () => true, hunt: { file: hunt() } } }); return out; };
  const card = async (): Promise<Review> => ((await call(`watch?ids=${ID}`)).reviews as Record<string, Review>)[ID]!, say = async (what: string, more: object = {}): Promise<unknown> => (await call('review', { id: ID, end: (await card()).end, what, ...more })).ok;
  it('earns one for working, and nothing for saying it again', async () => { put([you(0, 'Add a cart to it'), ...edit(1, 'a.ts')]); expect(await card()).toMatchObject({ done: '', asked: 'Add a cart to it', again: false }); expect(await say('ok')).toBe(true); expect(await say('ok')).toBe(true); expect(wise()).toBe('1 works'); expect(Object.values(readHunt(hunt()).xp)).toEqual([10]); // Once for each result
    expect((await card()).done).toBe('ok'); expect((await card()).rule).toBeUndefined(); expect(await say('keep', { text: 'x' })).toBe(false); });
  it('earns more when you said what was wrong and it works then, and your words can become a rule', async () => {
    const rows = [you(0, 'Add a cart to it'), ...edit(1, 'a.ts')]; put(rows); expect(await say('wrong')).toBe(true); expect((await card()).done).toBe('wrong'); expect(readHunt(hunt()).wise.all).toBe(0);
    put([...rows, you(5, HINT), ...edit(6, 'a.ts'), you(9, 'yes'), ...edit(10, 'b.ts')]); expect(await card()).toMatchObject({ done: '', again: true, asked: HINT }); expect(await say('ok')).toBe(true); expect(wise()).toBe('2 fixed');
    expect((await card()).rule).toEqual({ text: HINT, is: 'ask', file: 'CLAUDE.md' }); expect(await say('keep', { text: ' ' })).toBe(false); expect(await say('keep', { text: 'Use the cache.' })).toBe(true); expect(await say('keep', { text: 'Twice.' })).toBe(false); expect(wise()).toBe('3 fixed,rule'); expect(readFileSync(join(folder, 'CLAUDE.md'), 'utf8')).toContain('- Use the cache.\n'); expect((await card()).rule!.is).toBe('kept');
  });
  it('that works after all counts as tried, and an old card is refused', async () => { put([you(0, 'Add a cart to it'), ...edit(1, 'a.ts')]); await say('wrong'); expect(await say('ok')).toBe(true); expect(wise()).toBe('1 works'); expect(await say('ok', { end: 5 })).toBe(false); expect(await say('fix')).toBe(false); });
});

describe('a rule', () => {
  it('comes from your own words, short', () => { expect(wordsIn(`${HINT}\n<pasted_content id="1">a b c d e</pasted_content id="1">`)).toBe(HINT); expect(wordsIn('/loop do this every day')).toBe(''); expect(wordsIn('yes go on')).toBe(''); expect(wordsIn('word '.repeat(500)).length).toBeLessThan(402); });
  const read = (): string => readFileSync(join(folder, 'CLAUDE.md'), 'utf8');
  it('makes the file when there is none, and stands there once', () => { expect(keepRule(folder, ` ${HINT}\n now `)).toBeNull(); keepRule(folder, `${HINT} now`); keepRule(folder, 'Two'); expect(read()).toBe(`## Learned while working\n\n- ${HINT} now\n- Two\n`); expect(existsSync(join(folder, 'CLAUDE.md.new'))).toBe(false); });
  it('leaves the rest of the file as it is', () => {
    const top = '# Shop\r\n\r\nUse tabs.\r\n'; writeFileSync(join(folder, 'CLAUDE.md'), top); keepRule(folder, 'One'); expect(read()).toBe(`${top}\r\n## Learned while working\r\n\r\n- One\r\n`);
    writeFileSync(join(folder, 'CLAUDE.md'), `${read()}\r\n## Tests\r\n\r\nRun them.\r\n`); keepRule(folder, 'Two'); expect(read()).toBe(`${top}\r\n## Learned while working\r\n\r\n- One\r\n- Two\r\n\r\n## Tests\r\n\r\nRun them.\r\n`);
  });
  it('goes to the file the project uses, and is refused when empty or long', () => { mkdirSync(join(folder, '.claude')); writeFileSync(join(folder, '.claude', 'CLAUDE.md'), 'x'); expect(ruleFile(folder)).toBe('.claude/CLAUDE.md'); expect(keepRule(folder, ' ')).toContain('first'); expect(keepRule(folder, 'x'.repeat(700))).toContain('shorter'); expect(readFileSync(join(folder, '.claude', 'CLAUDE.md'), 'utf8')).toBe('x'); });
});
