import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
// @ts-expect-error plain JavaScript without types
import { inside, outputsOf, shownIn, viewFile } from '../dev/outputs.mjs';
// @ts-expect-error plain JavaScript without types
import { ghostsApi, openOutput } from '../dev/ghosts.mjs';

const says = (text: string): object => ({ type: 'assistant', message: { content: [{ type: 'text', text }] } }), uses = (name: string, input: object): object => ({ type: 'assistant', message: { content: [{ type: 'tool_use', name, input }] } });
let home = '', folder = '', n = 0, id = '';
const file = (p: string, text = '<p>hi'): string => { const f = join(folder, p); mkdirSync(join(f, '..'), { recursive: true }); writeFileSync(f, text); return f; };
const log = (...rows: object[]): void => { mkdirSync(join(home, 'projects', 'p'), { recursive: true }); appendFileSync(join(home, 'projects', 'p', `${id}.jsonl`), rows.map((r) => `${JSON.stringify(r)}\n`).join('')); };
const names = (): string[] => outputsOf(id, folder, { home }).map((o: { file: string }) => o.file).sort();
beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'outputs-')); folder = join(home, 'bikes'); id = `outputs-${++n}`; mkdirSync(folder); });
afterEach(() => rmSync(home, { recursive: true, force: true }));

describe('what a session shows', () => {
  it.each([
    [says('See [the view](docs/a%20b.html#A) and [code](src/a.ts)'), ['docs/a%20b.html']], [says('Edit `index.html`, look at `mockups/x.png`'), ['mockups/x.png']], [uses('Write', { file_path: 'docs/mockups/a.html' }), ['docs/mockups/a.html']], [uses('Write', { file_path: 'index.html' }), []],
    [uses('Bash', { command: "cat > docs/mockups/b.html <<'E'\nx" }), ['docs/mockups/b.html']], [{ ...says('[a](a.html)'), isSidechain: true }, []], [{ type: 'user', message: { content: '[a](a.html)' } }, []],
  ])('%j shows %j', (row, paths) => expect(shownIn(row)).toEqual(paths));
  it('lists files that exist in the folder once, and finds new ones later', () => {
    file('docs/mockups/a.html'); writeFileSync(join(home, 'secret.html'), 'x'); log(uses('Write', { file_path: join(folder, 'docs/mockups/a.html') }), says('[a](docs/mockups/a.html) [gone](docs/no.html) [out](../secret.html) [web](https://x.example/a.html)')); expect(names()).toEqual(['docs/mockups/a.html']);
    file('shot 1.png'); log(says(`[p](${pathToFileURL(join(folder, 'shot 1.png')).href})`)); expect(names()).toEqual(['docs/mockups/a.html', 'shot 1.png']);
  });
});

describe('looking at one', () => {
  it('stays in the folder and out of hidden ones', () => { file('.git/a.html'); file('a.html'); writeFileSync(join(home, 'b.html'), ''); expect(inside(folder, 'a.html')?.rel).toBe('a.html'); for (const p of ['../b.html', '.git/a.html', join(home, 'b.html'), '.']) expect(inside(folder, p)).toBeNull(); });
  it('gives an output and what it loads, always in a sandbox, and nothing else', () => {
    file('m/a.html'); file('m/kit/x.js'); file('m/notes.txt'); file('src/app.js'); file('src/page.html'); log(says('[a](m/a.html)')); const get = (p: string): { headers: Record<string, string> } | null => viewFile(id, folder, p, { home });
    expect(get('m/a.html')!.headers['Content-Security-Policy']).toBe('sandbox allow-scripts'); expect(get('m/kit/x.js')!.headers['Content-Security-Policy']).toBe('sandbox allow-scripts'); for (const p of ['m/notes.txt', 'src/app.js', 'src/page.html', '../a.html']) expect(get(p)).toBeNull();
  });
  it.each([['POST', '/api/ghosts/say'], ['POST', '/api/ghosts/view/x/m/a.html'], ['GET', '/api/ghosts'], ['GET', '/api/ghosts/watch?ids=x']])('refuses a sandboxed page: %s %s', async (method, url) => { let code = 0; await ghostsApi({ url, method, headers: { host: '127.0.0.1:1', origin: 'null' } }, { root: '', readBody: async () => '{}', send: (c: number) => { code = c; }, options: { home } }); expect(code).toBe(403); });
  it('lets a sandboxed page load its own files, but not from another site or name', async () => { const ask = async (headers: object): Promise<number> => { let code = 0; await ghostsApi({ url: '/api/ghosts/view/x/m/kit.js', method: 'GET', headers }, { root: '', readBody: async () => '{}', send: (c: number) => { code = c; }, options: { home } }); return code; }; expect(await ask({ host: '127.0.0.1:1', origin: 'null' })).toBe(404); expect(await ask({ host: '127.0.0.1:1', origin: 'https://x.example' })).toBe(403); expect(await ask({ host: 'x.example', origin: 'null' })).toBe(403); });
  it('opens only what the session made, as an address and without a shell', async () => {
    file('m/a & b.html'); file('x.html'); log(says('[a](<m/a & b.html>)')); const runs: unknown[] = [], o = { tools: [{ folder, sessions: [{ id }] }], home, platform: 'win32', run: (...a: unknown[]) => { runs.push(a); } };
    expect(await openOutput({ id, file: 'x.html' }, o)).toMatch(/gone/); expect(runs).toEqual([]); expect(await openOutput({ id, file: 'm/a & b.html' }, o)).toBeNull(); expect(runs).toEqual([['rundll32.exe', ['url.dll,FileProtocolHandler', expect.stringMatching(/^file:\/\/\/.*m\/a%20&%20b\.html$/)]]]);
  });
});
