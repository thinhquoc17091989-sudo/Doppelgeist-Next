import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
// @ts-expect-error plain JS module
import { answer, asksIn, fixSent, lastTurn, linesFor, resultOf, reviewOf, runTests } from '../dev/review.mjs';
import { SAYS, sumOf, type Review } from '../src/ghosts/review';

let home = '', folder = '', n = 0; const T0 = Date.parse('2026-12-20T10:00:00Z'), at = (s: number): string => new Date(T0 + s * 1000).toISOString();
beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'review-')); folder = join(home, 'shop'); mkdirSync(folder); mkdirSync(join(home, 'projects', 'shop'), { recursive: true }); });
afterEach(() => rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
type Row = Record<string, unknown>;
const you = (s: number, text: string): Row => ({ type: 'user', timestamp: at(s), message: { content: text } });
const call = (s: number, name: string, input: object, output = 'ok', more: Row = {}, error = false): Row[] => { const id = `c${n++}`; return [{ type: 'assistant', timestamp: at(s), message: { content: [{ type: 'tool_use', id, name, input }] } }, { type: 'user', timestamp: at(s + 1), message: { content: [{ type: 'tool_result', tool_use_id: id, content: output, is_error: error }] }, ...more }]; };
const edit = (s: number, f: string, lines: string[], error = false): Row[] => call(s, 'Edit', { file_path: join(folder, f), old_string: 'a', new_string: 'b' }, 'ok', { toolUseResult: { structuredPatch: [{ lines }] } }, error);
const test = (s: number, output: string): Row[] => call(s, 'Bash', { command: 'npx vitest run | tail -3' }, output);
const card = (id: string, rows: Row[], o: object = {}): Review | null => { writeFileSync(join(home, 'projects', 'shop', `${id}.jsonl`), rows.map((r) => JSON.stringify(r)).join('\n')); return reviewOf({ id }, folder, { home, file: join(home, 'reviews.json'), ...o }); };

describe('what a test run says', () => {
  it('finds failures that a pipe made look like a success', () => { expect(resultOf('Tests  2 failed | 10 passed (12)', false)).toEqual({ ok: false, n: 0 }); expect(resultOf(' FAIL  test/a.test.ts', false)!.ok).toBe(false); expect(resultOf('12 passed', true)!.ok).toBe(false); });
  it('counts what passed, and does not guess', () => { expect(resultOf('Test Files  3 passed (3)\n Tests  \u001b[32m24 passed\u001b[0m (24)', false)).toEqual({ ok: true, n: 24 }); expect(resultOf('5 passed, 0 failed', false)).toEqual({ ok: true, n: 5 }); expect(resultOf('ok  shop/cart 0.3s', false)!.ok).toBe(true); expect(resultOf('', false)).toBeNull(); });
});

describe('the last turn', () => {
  it('starts at your last message', () => {
    expect([asksIn(you(0, 'Go on')), asksIn(you(0, '<system-reminder>x</system-reminder>')), asksIn(you(0, '[Request interrupted by user]')), asksIn({ ...you(0, 'x'), isMeta: true }), asksIn(call(0, 'Bash', {})[1])]).toEqual([true, false, false, false, false]);
    const t = lastTurn([you(0, 'One'), ...edit(1, 'old.ts', ['-a', '+b']), you(5, 'Two'), ...edit(6, 'new.ts', ['+b'])]); expect([...t.files.keys()]).toEqual([join(folder, 'new.ts')]); expect(t.start).toBe(T0 + 5000);
  });
});

describe('the card', () => {
  it('puts the file that matters first, with all its edits, and leaves out what failed or lies elsewhere', () => {
    const r = card('a', [you(0, 'Go'), ...edit(1, 'README.md', Array(50).fill('+x')), ...edit(3, 'test/pay.test.ts', Array(30).fill('+x')), ...edit(5, 'src/pay.ts', ['-a', '+b', ' c']), ...edit(7, 'src/pay.ts', ['+d']), ...edit(9, 'src/no.ts', ['+d'], true), ...edit(11, '../other.ts', ['+x'])])!;
    expect(r.files).toEqual([{ f: 'src/pay.ts', a: 2, d: 1 }, { f: 'test/pay.test.ts', a: 30, d: 0 }, { f: 'README.md', a: 50, d: 0 }]); expect(linesFor('a', folder, 'src/pay.ts', { home })).toEqual({ lines: ['@', '-a', '+b', ' c', '@', '+d'], more: 0 }); expect(linesFor('a', folder, 'src/no.ts', { home })).toBeNull();
  });
  it('says how far its tests can be trusted', () => {
    const go = you(0, 'Go'), code = edit(1, 'a.ts', ['+x']), ok = test(5, '24 passed'), late = edit(9, 'b.ts', ['+x']);
    expect(card('a', [go, ...code, ...ok])).toMatchObject({ tests: 'ok', n: 24 }); expect(card('b', [go, ...code, ...ok, ...late])!.tests).toBe('stale'); expect(card('c', [go, ...code])!.tests).toBe('none'); expect(card('d', [go, ...code, ...test(5, '1 failed | 3 passed')])!.tests).toBe('failed');
    expect(card('e', [go, ...code, ...ok, ...edit(9, 'notes.md', ['+x'])])!.tests).toBe('ok'); expect(card('f', [go, ...edit(1, 'notes.md', ['+x'])])!.tests).toBe('text'); expect(card('g', [go, ...ok])).toBeNull(); expect(card('h', [go, ...code, you(20, 'Thanks')])).toBeNull();
  });
  it('knows the answer until it changes more, and the other session on the same file', () => {
    const rows = [you(0, 'Go'), ...edit(1, 'a.ts', ['+x'])]; card('x', [you(0, 'Me too'), ...edit(1, 'A.ts'.toLowerCase(), ['+y'])]); const r = card('a', rows, { others: [{ id: 'x', title: 'Faster start' }] })!; expect(r).toMatchObject({ done: '', files: [{ f: 'a.ts', also: 'Faster start' }] });
    answer('a', r.end, 'ok', join(home, 'reviews.json')); expect(reviewOf({ id: 'a' }, folder, { home, file: join(home, 'reviews.json') }).done).toBe('ok'); expect(card('a', [...rows, you(9, 'More'), ...edit(10, 'a.ts', ['+z'])])!.done).toBe('');
  });
  it('counts a fix once your message has reached the session, once', () => {
    const file = join(home, 'reviews.json'), rows = [you(0, 'Go'), ...edit(1, 'a.ts', ['+x'])], r = card('a', rows)!, sent = (): boolean => fixSent('a', { home, file }); expect(sent()).toBe(false); answer('a', r.end, 'fix', file);
    expect(sent()).toBe(false); expect(reviewOf({ id: 'a' }, folder, { home, file }).done).toBe(''); card('a', [...rows, you(9, 'Test the long break too')]); expect(sent()).toBe(true); expect(sent()).toBe(false);
  });
  it('finds what the terminal changed while it worked', () => {
    const git = (...a: string[]): unknown => execFileSync('git', a, { cwd: folder, stdio: 'ignore' }); git('init'); writeFileSync(join(folder, 'made.ts'), 'one\ntwo\n'); const s = (Date.now() - T0) / 1000;
    const r = card('a', [you(s - 30, 'Go'), ...call(s - 20, 'Bash', { command: 'python gen.py > made.ts' }), { type: 'assistant', timestamp: at(s + 1), message: { content: [{ type: 'text', text: 'Done' }] } }])!; expect(r.files).toEqual([{ f: 'made.ts', a: 0, d: 0, shell: true }]); expect(r.tests).toBe('none'); expect(linesFor('a', folder, 'made.ts', { home })!.lines.slice(0, 3)).toEqual(['@', '+one', '+two']);
  });
  it('runs the tests of the project when asked, and believes that result', async () => {
    const rows = [you(0, 'Go'), ...edit(1, 'a.ts', ['+x'])]; expect(card('a', rows)!.can).toBe(false); expect(runTests(folder)).toContain('npm test'); writeFileSync(join(folder, 'package.json'), JSON.stringify({ scripts: { test: 'node t.js' } })); const now = (): Review => reviewOf({ id: 'a' }, folder, { home });
    const run = async (code: string): Promise<Review> => { writeFileSync(join(folder, 't.js'), code); expect(runTests(folder, { command: ['node', ['t.js']] })).toBeNull(); expect(now()).toMatchObject({ running: true, can: true }); while (now().running) await new Promise((r) => setTimeout(r, 30)); return now(); };
    expect(await run('console.log("7 passed")')).toMatchObject({ tests: 'ok', n: 7 }); expect(await run('process.exit(1)')).toMatchObject({ tests: 'failed' });
  });
  it('is said in few words', () => { expect(sumOf({ files: [{ f: 'a', a: 1, d: 0 }] } as Review)).toBe('1 file changed'); for (const w of Object.values(SAYS)) expect(w.split(' ').length).toBeLessThan(6); });
});
