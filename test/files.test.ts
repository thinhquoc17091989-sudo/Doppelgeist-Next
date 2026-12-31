/** “@” in a message box: which files of a project are found (dev/files.mjs), and what is being typed (src/ghosts/mention.ts). */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error plain JavaScript without types
import { filesOf, findFiles, matching, SHOWN } from '../dev/files.mjs';
// @ts-expect-error plain JavaScript without types
import { ghostsApi } from '../dev/ghosts.mjs';
// @ts-expect-error plain JavaScript without types
import { onPath } from '../bin/system-program.mjs';
import { atWord, mentionOf } from '../src/ghosts/mention';

let at = '';
beforeEach(() => { at = mkdtempSync(join(tmpdir(), 'dg-files-')); });
afterEach(() => rmSync(at, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
const make = (...paths: string[]): void => { for (const p of paths) { mkdirSync(join(at, p, '..'), { recursive: true }); writeFileSync(join(at, p), 'x'); } };
const FILES = ['README.md', 'docs/ride plan.md', 'docs/locks.md', 'src/rides.ts', 'src/ui/ride-card.ts', 'src/ui/chatdock.ts', 'test/rides.test.ts'];

describe('which files fit', () => {
  it('takes the name first, then the path, then letters in their order', () => {
    expect(matching(FILES, 'rides')).toEqual(['src/rides.ts', 'test/rides.test.ts']);
    expect(matching(FILES, 'ui')).toEqual(['src/ui/chatdock.ts', 'src/ui/ride-card.ts']);
    expect(matching(FILES, 'chdk')).toEqual(['src/ui/chatdock.ts']);
    expect(matching(FILES, 'RIDE')[0]).toBe('src/rides.ts');
    expect(matching(FILES, '')[0]).toBe('README.md'); expect(matching(['.env.sample', 'a/.kiro/x.md', 'b/c.md'], '')).toEqual(['b/c.md', '.env.sample', 'a/.kiro/x.md']);
  });
  it('reads * as anything and ? as one letter, over the whole name, or with a slash over the end of the path', () => {
    expect(matching(FILES, '*.md')).toEqual(['README.md', 'docs/locks.md', 'docs/ride plan.md']);
    expect(matching(FILES, 'ride*')).toEqual(['src/rides.ts', 'docs/ride plan.md', 'test/rides.test.ts', 'src/ui/ride-card.ts']);
    expect(matching(FILES, 'ride?.ts')).toEqual(['src/rides.ts']);
    expect(matching(FILES, 'src/*.ts')).toEqual(['src/rides.ts', 'src/ui/chatdock.ts', 'src/ui/ride-card.ts']);
    expect(matching(FILES, 'ui/**card*')).toEqual(['src/ui/ride-card.ts']);
    expect(matching(FILES, '*.py')).toEqual([]); expect(matching(FILES, '(.*')).toEqual([]);
  });
});

describe('the files of a project', () => {
  it('leaves out what git ignores, and what has been removed', async () => {
    make('src/rides.ts', 'secret/key.txt', 'notes.md', 'old.md'); writeFileSync(join(at, '.gitignore'), 'secret/\n');
    const git = (...a: string[]): void => void execFileSync(onPath('git'), a, { cwd: at, stdio: 'ignore' });
    git('init', '-q'); git('add', 'old.md'); rmSync(join(at, 'old.md'));
    expect((await findFiles(at, '')).files.sort()).toEqual(['.gitignore', 'notes.md', 'src/rides.ts']);
    expect(await findFiles(at, '*.md')).toEqual({ files: ['notes.md'], total: 1 });
  });
  it('looks through the folder where there is no git, and shows only so many', async () => {
    make('a/b/deep.md', 'node_modules/x/index.js', ...Array.from({ length: SHOWN + 5 }, (_, i) => `many/f${i}.txt`));
    expect(await filesOf(at, { fresh: 0 })).toContain('a/b/deep.md');
    expect((await findFiles(at, 'index.js')).files).toEqual([]);
    const r = await findFiles(at, '*.txt'); expect([r.files.length, r.total]).toEqual([SHOWN, SHOWN + 5]);
  });
  it('is asked for by a session or a tool, and only one the page knows', async () => {
    make('notes.md');
    const call = async (body: object): Promise<Record<string, unknown>> => {
      let got: Record<string, unknown> = {};
      await ghostsApi({ url: '/api/ghosts/files', method: 'POST', headers: { host: '127.0.0.1:1' } }, { root: at, readBody: async () => JSON.stringify(body), send: (_: number, b: Record<string, unknown>) => { got = b; }, options: { home: join(at, 'no-claude'), file: join(at, 'ghosts.json') } });
      return got;
    };
    const key = process.platform === 'win32' ? at.toLowerCase() : at;
    expect(await call({ key, q: 'note' })).toMatchObject({ ok: true, files: ['notes.md'] });
    expect(await call({ id: 'nobody', q: '' })).toMatchObject({ ok: false });
  });
});

describe('what is being looked for', () => {
  it('is the @ word the cursor is at the end of, and no other', () => {
    expect(atWord('@', 1)).toEqual({ from: 0, q: '' });
    expect(atWord('look at @src/*.ts', 17)).toEqual({ from: 8, q: 'src/*.ts' });
    expect(atWord('see (@"ride pl', 14)).toEqual({ from: 5, q: 'ride pl' });
    expect(atWord('@rides and more', 6)).toEqual({ from: 0, q: 'rides' });
    expect(atWord('write to someone@example.org', 28)).toBeNull();
    expect(atWord('@rides ', 7)).toBeNull();
  });
  it('is put in the way Claude Code writes it', () => { expect([mentionOf('src/a.ts'), mentionOf('docs/ride plan.md')]).toEqual(['@src/a.ts', '@"docs/ride plan.md"']); });
});
