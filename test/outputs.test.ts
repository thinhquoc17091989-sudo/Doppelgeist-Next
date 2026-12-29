import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
// @ts-expect-error plain JavaScript without types
import { inside, linked, outputsOf, shownIn, viewFile } from '../dev/outputs.mjs';
// @ts-expect-error plain JavaScript without types
import { ghostsApi, openLinked, openOutput, openWeb } from '../dev/ghosts.mjs';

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
    [uses('Bash', { command: "cat > docs/mockups/b.html <<'E'\nx" }), ['docs/mockups/b.html']], [uses('Edit', { file_path: 'docs/mockups/a.html' }), ['docs/mockups/a.html']], [uses('Write', { file_path: 'docs/design.md' }), ['docs/design.md']], [uses('Edit', { file_path: 'requirements.md' }), ['requirements.md']], [uses('Edit', { file_path: 'README.md' }), []], [says('[notes](notes.md)'), ['notes.md']],
    [uses('Bash', { command: 'powershell -NoProfile -Command "Start-Process \'C:\\w\\docs\\a.html\'"' }), ['C:\\w\\docs\\a.html']], [uses('Bash', { command: 'npm run build; start "" docs/a.html' }), ['docs/a.html']], [uses('PowerShell', { command: 'ii "a b.html"' }), ['a b.html']], [uses('Bash', { command: "python -c \"open('a.html')\"; cat docs/mockups/a.html; npm start" }), []],
    [{ ...says('[a](a.html)'), isSidechain: true }, []], [{ type: 'user', message: { content: '[a](a.html)' } }, []],
  ])('%j shows %j', (row, paths) => expect(shownIn(row)).toEqual(paths));
  it.each([
    ['To see it as a phone, open this file instead:\n\n`game/phone.html`', ['game/phone.html']],
    ['**Build:** `dist/app.html`, and the report is `out/run.pdf`.', ['dist/app.html', 'out/run.pdf']],
    ['Open `phone.html` to see it.', ['phone.html']],
    ['Check `app.html`, then double-click `help.pdf`.', ['app.html', 'help.pdf']],
    ['Put `app.html` in your browser.', ['app.html']],
    ['Please check the tests. I changed `index.html`, and I checked `ghosts.html`.', []],
    ['I changed `game/main.ts`, `notes.md` and `ghosts.html`, and wrote index.html.', []],
  ])('a page named in %j', (text, paths) => expect(shownIn(says(text))).toEqual(paths));
  it('lists files that exist in the folder once, and finds new ones later', () => {
    file('docs/mockups/a.html'); writeFileSync(join(home, 'secret.html'), 'x'); log(uses('Write', { file_path: join(folder, 'docs/mockups/a.html') }), says('[a](docs/mockups/a.html) [gone](docs/no.html) [out](../secret.html) [web](https://x.example/a.html)')); expect(names()).toEqual(['docs/mockups/a.html']);
    file('shot 1.png'); log(says(`[p](${pathToFileURL(join(folder, 'shot 1.png')).href})`)); expect(names()).toEqual(['docs/mockups/a.html', 'shot 1.png']);
  });
});

describe('a path written from a subfolder, after a cd', () => {
  it('is found when one folder has it, and not guessed between two or from a bare name', () => {
    file('app/game/mockups/a.html'); file('app/b.html'); log(says('Open `game/mockups/a.html` or `b.html`.')); expect(names()).toEqual(['app/game/mockups/a.html']); expect(linked(folder, 'game/mockups/a.html:3')?.line).toBe(3);
    file('other/game/mockups/a.html'); expect(names()).toEqual([]); expect(linked(folder, 'game/mockups/a.html')).toBeNull();
  });
});

describe('a mockup that a script made', () => {
  const T = Date.UTC(2026, 0, 1), at = (ms: number): string => new Date(T + ms).toISOString(), run = (id: string, command: string): object => ({ type: 'assistant', timestamp: at(0), message: { content: [{ type: 'tool_use', id, name: 'Bash', input: { command } }] } }), done = (id: string): object => ({ type: 'user', timestamp: at(9000), message: { content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }] } });
  const saved = (p: string, ms: number): void => utimesSync(file(p), (T + ms) / 1000, (T + ms) / 1000);
  it('counts when it was saved while the command ran, not when it was only read', () => {
    saved('docs/mockups/new.html', 5000); saved('docs/mockups/old.html', -60000); log(run('t1', "python - <<'E'\nopen('docs/mockups/new.html','w')\nopen('docs/mockups/old.html')\nE")); expect(names()).toEqual([]);
    log(done('t1')); expect(names()).toEqual(['docs/mockups/new.html']); saved('docs/mockups/new.html', 99000); expect(names()).toEqual(['docs/mockups/new.html']);
  });
  it('is found behind a variable for its folder', () => { saved('docs/mockups/new.html', 5000); log(run('t2', 'node make.mjs $R/docs/mockups/new.html'), done('t2')); expect(names()).toEqual(['docs/mockups/new.html']); });
});

describe('looking at one', () => {
  it('shows a document as plain text, and only one the session made', () => { file('m/a.html'); file('m/plan.md', '# Plan'); file('m/other.md'); log(says('[a](m/a.html) [p](m/plan.md)')); const v = viewFile(id, folder, 'm/plan.md', { home }); expect(v.headers['Content-Type']).toMatch(/^text\/plain/); expect(String(v.body)).toBe('# Plan'); expect(viewFile(id, folder, 'm/other.md', { home })).toBeNull(); });

  it('stays in the folder and out of hidden ones', () => { file('.git/a.html'); file('a.html'); writeFileSync(join(home, 'b.html'), ''); expect(inside(folder, 'a.html')?.rel).toBe('a.html'); for (const p of ['../b.html', '.git/a.html', join(home, 'b.html'), '.']) expect(inside(folder, p)).toBeNull(); });
  it('gives an output and what it loads, always in a sandbox, and nothing else', () => {
    file('m/a.html'); file('m/kit/x.js'); file('m/notes.txt'); file('src/app.js'); file('src/page.html'); log(says('[a](m/a.html)')); const get = (p: string): { headers: Record<string, string> } | null => viewFile(id, folder, p, { home });
    expect(get('m/a.html')!.headers['Content-Security-Policy']).toBe('sandbox allow-scripts'); expect(get('m/kit/x.js')!.headers['Content-Security-Policy']).toBe('sandbox allow-scripts'); for (const p of ['m/notes.txt', 'src/app.js', 'src/page.html', '../a.html']) expect(get(p)).toBeNull();
  });
  it.each([['POST', '/api/ghosts/say'], ['POST', '/api/ghosts/view/x/m/a.html'], ['GET', '/api/ghosts'], ['GET', '/api/ghosts/watch?ids=x']])('refuses a sandboxed page: %s %s', async (method, url) => { let code = 0; await ghostsApi({ url, method, headers: { host: '127.0.0.1:1', origin: 'null' } }, { root: '', readBody: async () => '{}', send: (c: number) => { code = c; }, options: { home } }); expect(code).toBe(403); });
  it('lets a sandboxed page load its own files, but not from another site or name', async () => { const ask = async (headers: object): Promise<number> => { let code = 0; await ghostsApi({ url: '/api/ghosts/view/x/m/kit.js', method: 'GET', headers }, { root: '', readBody: async () => '{}', send: (c: number) => { code = c; }, options: { home } }); return code; }; expect(await ask({ host: '127.0.0.1:1', origin: 'null' })).toBe(404); expect(await ask({ host: '127.0.0.1:1', origin: 'https://x.example' })).toBe(403); expect(await ask({ host: 'x.example', origin: 'null' })).toBe(403); });
  it('opens a linked file of the project in VS Code at its line, and none outside it', async () => {
    const a = file('src/a b.ts'); file('.kiro/steering/x.md'); writeFileSync(join(home, 'secret.txt'), ''); const at = (p: string): unknown => { const l = linked(folder, p); return l && [l.file.replace(/\\/g, '/').split('/bikes/')[1], l.line]; };
    expect(at('src/a%20b.ts:12')).toEqual(['src/a b.ts', 12]); expect(at('src/a%20b.ts#L7-L9')).toEqual(['src/a b.ts', 7]); expect(at(a)).toEqual(['src/a b.ts', 0]); expect(at('.kiro/steering/x.md')).toEqual(['.kiro/steering/x.md', 0]); for (const p of ['../secret.txt', 'src', 'none.ts', '', 'https://x.example/a.ts', '--version']) expect(at(p)).toBeNull();
    const runs: unknown[][] = [], o = { tools: [{ folder, sessions: [{ id }] }], code: 'Code.exe', run: (...x: unknown[]) => { runs.push(x); } }; expect(await openLinked({ id, path: '../secret.txt' }, o)).toMatch(/not in this project/); expect(await openLinked({ id: 'other', path: 'src/a%20b.ts' }, o)).toMatch(/not in this/); expect(runs).toEqual([]); expect(await openLinked({ id, path: 'src/a%20b.ts:3' }, o)).toBeNull(); expect(runs).toEqual([['Code.exe', [folder, '--goto', expect.stringMatching(/a b\.ts:3$/)]]]);
  });
  it('opens web addresses only', async () => { const runs: unknown[] = [], o = { platform: 'win32', run: (...x: unknown[]) => { runs.push(x); } }; for (const url of ['file:///c:/x.exe', 'javascript:1', 'calc', undefined]) expect(await openWeb({ url }, o)).toMatch(/no web/); expect(runs).toEqual([]); expect(await openWeb({ url: 'https://x.example/a?b=1&c' }, o)).toBeNull(); expect(runs).toEqual([['rundll32.exe', ['url.dll,FileProtocolHandler', 'https://x.example/a?b=1&c']]]); });
  it('opens only what the session made, as an address and without a shell', async () => {
    file('m/a & b.html'); file('x.html'); log(says('[a](<m/a & b.html>)')); const runs: unknown[] = [], o = { tools: [{ folder, sessions: [{ id }] }], home, platform: 'win32', run: (...a: unknown[]) => { runs.push(a); } };
    expect(await openOutput({ id, file: 'x.html' }, o)).toMatch(/gone/); expect(runs).toEqual([]); expect(await openOutput({ id, file: 'm/a & b.html' }, o)).toBeNull(); expect(runs).toEqual([['rundll32.exe', ['url.dll,FileProtocolHandler', expect.stringMatching(/^file:\/\/\/.*m\/a%20&%20b\.html$/)]]]);
  });
});
