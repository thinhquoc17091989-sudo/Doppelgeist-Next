import { appendFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
// @ts-expect-error - plain JavaScript, no types
import { daysAgo, readStats, totals } from '../dev/stats.mjs';

const home = mkdtempSync(join(tmpdir(), 'doppel-stats-'));
const dir = join(home, 'projects', 'C--shop');
mkdirSync(dir, { recursive: true });
const file = join(dir, 'one.jsonl');
const at = '2026-12-20T10:00:00.000Z';
const row = (o: object) => `${JSON.stringify({ cwd: 'C:\\work\\shop', timestamp: at, ...o })}\n`;
const said = (uuid: string, content: unknown, more: object = {}) => row({ type: 'user', uuid, message: { role: 'user', content }, ...more });
const use = (id: string, name: string, input: object) => row({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name, input }] } });
const result = (id: string, failed = false) => row({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, is_error: failed, content: '' }] } });
afterAll(() => rmSync(home, { recursive: true, force: true }));

describe('what you asked', () => {
  it('counts your requests, the files changed for each and its commits, and leaves out what nobody typed', async () => {
    appendFileSync(file, said('u1', 'add a checkout page')
      + use('a', 'Write', { file_path: 'C:\\work\\shop\\pay.ts' }) + result('a')
      + use('b', 'Edit', { file_path: 'C:\\work\\shop\\pay.ts' }) + result('b')
      + use('c', 'Edit', { file_path: 'C:\\work\\shop\\no.ts' }) + result('c', true)
      + use('d', 'Bash', { command: 'git add -A && git commit -m "pay"' }) + result('d')
      + said('m', 'a note for the model', { isMeta: true })
      + said('s', 'the story so far', { isCompactSummary: true })
      + said('i', '[Request interrupted by user]')
      + said('n', '<task-notification>done</task-notification>', { origin: { kind: 'task-notification' } })
      + said('u2', [{ type: 'text', text: '<ide_opened_file>x</ide_opened_file>' }, { type: 'text', text: 'and the history' }]));
    const l = await readStats({ home });
    expect(l.map((a: { text: string }) => a.text).sort()).toEqual(['add a checkout page', 'and the history']);
    expect(l.find((a: { text: string }) => a.text === 'add a checkout page')).toMatchObject({ id: 'one', project: 'shop', files: 1, commits: 1 });
  });

  it('reads only what was added since, a line still being written once it is whole, and a repeated row once', async () => {
    const whole = said('u3', 'publish it');
    appendFileSync(file, whole.slice(0, 20));
    expect(await readStats({ home })).toHaveLength(2);
    appendFileSync(file, whole.slice(20));
    appendFileSync(join(dir, 'two.jsonl'), said('u3', 'publish it'));
    const both = await Promise.all([readStats({ home }), readStats({ home })]);
    expect(both.map((l: unknown[]) => l.length)).toEqual([3, 3]);
  });

  it('adds up the last days, today among them', () => {
    const now = new Date('2026-12-20T15:00:00').getTime(), ask = (days: number) => ({ at: now - days * 864e5, files: 2, commits: 1 });
    expect(daysAgo(now - 864e5, now)).toBe(1);
    expect(totals([ask(0), ask(6), ask(7)], 7, now)).toEqual({ requests: 2, files: 4, commits: 2 });
  });
});
