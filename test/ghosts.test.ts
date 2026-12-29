import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error plain JavaScript without types
import { changeGhost, findCode, ghosts, ghostsApi, jumpTo, keepPlace, LOOKS, openInIde, restSession, startPlace } from '../dev/ghosts.mjs';
// @ts-expect-error plain JavaScript without types
import { renameSession } from '../dev/names.mjs';
import { LIMIT, Queue } from '../src/ghosts/queue';
import { H, lay, move, newRunner, W, ZONE } from '../src/ghosts/circuit';
import { active, pageOf, type Session } from '../src/ghosts/common';
import type { State } from '../src/ghosts/sprite';

let home = '', file = '';
type T = { key: string; name: string; look: string; state: State; hidden: boolean; here: boolean; folder: string; sessions: { id: string; state: string; since: number }[] };
const isAlive = (): boolean => true, since = Date.now() - 1000, ID = 'aaaaaaaa-1';
const session = (pid: number, id: string, folder: string): void => {
  mkdirSync(join(home, 'sessions'), { recursive: true }); mkdirSync(join(home, 'projects', id), { recursive: true }); mkdirSync(folder, { recursive: true });
  writeFileSync(join(home, 'sessions', `${pid}.json`), JSON.stringify({ pid, sessionId: id, cwd: folder, status: 'idle', statusUpdatedAt: since }));
  writeFileSync(join(home, 'projects', id, `${id}.jsonl`), JSON.stringify({ type: 'user', cwd: folder }));
};
const all = (root = ''): T[] => ghosts({ home, file, root, isAlive });
beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'ghosts-')); file = join(home, 'mine', 'ghosts.json'); session(1, ID, join(home, 'bikes')); session(2, 'bbbbbbbb-2', join(home, 'alarm')); });
afterEach(() => rmSync(home, { recursive: true, force: true }));

describe('a ghost per tool', () => {
  it('gives every folder its own look, and keeps it when a folder joins', () => {
    const first = all(); expect(first.map((t) => [t.name, t.look])).toEqual([['alarm', LOOKS[0]], ['bikes', LOOKS[1]]]);
    session(3, 'cccccccc-3', join(home, 'aaa')); expect(all().map((t) => [t.name, t.look])).toEqual([['aaa', LOOKS[2]], ['alarm', LOOKS[0]], ['bikes', LOOKS[1]]]);
  });
  it('knows the project it runs for', () => expect(all(join(home, 'bikes')).filter((t) => t.here).map((t) => t.name)).toEqual(['bikes']));
  it('changes name, look and hidden, and an empty name gives the folder’s name back', () => {
    const tools = all(), key = tools[1]!.key, now = (): T => all().find((t) => t.key === key)!;
    expect(changeGhost({ key, name: '  City bikes ', look: LOOKS[9], hidden: true }, { file, tools })).toBeNull(); expect(now()).toMatchObject({ name: 'City bikes', look: LOOKS[9], hidden: true });
    changeGhost({ key, name: ' ' }, { file, tools }); expect(now()).toMatchObject({ name: 'bikes', look: LOOKS[9] });
  });
  it('refuses a look or folder it does not know, and saves nothing', () => {
    const tools = all(), before = readFileSync(file, 'utf8'); expect(changeGhost({ key: tools[0]!.key, look: '../x' }, { file, tools })).toMatch(/no such ghost/); expect(changeGhost({ key: '__proto__', name: 'x' }, { file, tools })).toMatch(/no sessions/); expect(readFileSync(file, 'utf8')).toBe(before);
  });
  it('lets a finished session rest until it does something new', () => {
    const tools = all(); expect(tools[1]!.state).toBe('needs'); expect(restSession(ID, { file, tools })).toBeNull(); expect(all()[1]!.state).toBe('rest'); expect(restSession('nobody', { file, tools })).toMatch(/gone/);
    writeFileSync(join(home, 'sessions', '1.json'), JSON.stringify({ pid: 1, sessionId: ID, cwd: join(home, 'bikes'), status: 'idle', statusUpdatedAt: since + 500 })); expect(all()[1]!.state).toBe('needs');
  });
  it('starts again from a broken settings file', () => { all(); writeFileSync(file, '{"tools": [1'); expect(all()).toHaveLength(2); });
});

describe('renaming a session', () => {
  const names = (): string => join(home, 'mine', 'names.json'), path = (): string => join(home, 'projects', ID, `${ID}.jsonl`), line = (o: object): void => appendFileSync(path(), `${JSON.stringify(o)}\n`);
  const list = (): { id: string; title: string; since: number }[] => (ghosts({ home, file, root: '', isAlive, names: names() }) as unknown as { sessions: { id: string; title: string; since: number }[] }[]).flatMap((t) => t.sessions);
  const title = (): string => list().find((s) => s.id === ID)!.title, rename = (name: unknown, id = ID): string | null => renameSession({ id, name }, { tools: ghosts({ home, file, root: '', isAlive, names: names() }), names: names(), home });
  beforeEach(() => { appendFileSync(path(), '\n'); line({ type: 'ai-title', aiTitle: 'Old name' }); });
  it('writes it where Claude Code keeps its names, on one line', () => {
    expect(title()).toBe('Old name'); expect(rename('  Late\n return\u0007 fee ')).toBeNull(); expect(title()).toBe('Late return fee');
    expect(JSON.parse(readFileSync(path(), 'utf8').trim().split('\n').at(-1)!)).toEqual({ type: 'custom-title', customTitle: 'Late return fee', sessionId: ID });
  });
  it('holds when the running session writes its old name again, until it gets a new one elsewhere', () => {
    line({ type: 'custom-title', customTitle: 'First', sessionId: ID }); rename('Second'); rename('Third');
    for (const old of ['First', 'Second']) { line({ type: 'custom-title', customTitle: old, sessionId: ID }); expect(title()).toBe('Third'); }
    line({ type: 'custom-title', customTitle: 'Named in VS Code', sessionId: ID }); expect(title()).toBe('Named in VS Code');
  });
  it('leaves a line that is still being written alone, and keeps the name itself', () => {
    appendFileSync(path(), '{"type":"us'); const was = readFileSync(path(), 'utf8'); expect(rename('Mine')).toBeNull(); expect(readFileSync(path(), 'utf8')).toBe(was); expect(title()).toBe('Mine');
  });
  it('does not make an ended session look active', () => {
    rmSync(join(home, 'sessions', '1.json')); const at = new Date(Date.now() - 3_600_000); utimesSync(path(), at, at); const was = list().find((s) => s.id === ID)!.since;
    expect(rename('Mine')).toBeNull(); expect(list().find((s) => s.id === ID)).toMatchObject({ title: 'Mine', since: was });
  });
  it.each([['', /name first/], [' \n ', /name first/], [undefined, /name first/]])('refuses %j', (name, why) => { const was = readFileSync(path(), 'utf8'); expect(rename(name)).toMatch(why); expect(readFileSync(path(), 'utf8')).toBe(was); });
  it('refuses a session it does not know, and cuts a very long name', () => { expect(rename('x', '../x')).toMatch(/gone/); expect(rename('x', 'nobody')).toMatch(/gone/); rename('a'.repeat(300)); expect(title()).toHaveLength(100); });
});

describe('jumping to a session', () => {
  const go = async (id: string, o: object = {}): Promise<{ hint: string | null; runs: [string, string[]][] }> => { const runs: [string, string[]][] = []; return { hint: await jumpTo(id, { tools: all(), code: 'Code.exe', wait: 0, run: (exe: string, args: string[]) => { runs.push([exe, args]); }, ...o }), runs }; };
  it('brings the folder’s window to the front, then opens the session', async () => expect(await go(ID)).toEqual({ hint: null, runs: [['Code.exe', [join(home, 'bikes')]], ['Code.exe', ['--open-url', '--', `vscode://anthropic.claude-code/open?session=${ID}`]]] }));
  it('puts the window on top before it opens the session, and waits for that', async () => {
    const did: string[] = []; await go(ID, { run: (_: string, a: string[]) => { did.push(a[0]!); }, show: async (dir: string) => { await new Promise((r) => setTimeout(r, 20)); did.push(`show ${dir}`); } });
    expect(did).toEqual([join(home, 'bikes'), `show ${join(home, 'bikes')}`, '--open-url']);
  });
  it('starts nothing for a session it does not know, a folder that is gone, or without VS Code', async () => {
    expect(await go('zzzzzzzz-9')).toMatchObject({ runs: [] }); expect(await go(ID, { code: null })).toMatchObject({ hint: expect.stringMatching(/not found/), runs: [] });
    const tools = all(); rmSync(join(home, 'bikes'), { recursive: true }); expect(await go(ID, { tools })).toMatchObject({ hint: expect.stringMatching(/is gone/), runs: [] });
  });
  it('says why VS Code did not start', async () => expect((await go(ID, { run: () => { throw new Error('denied'); } })).hint).toMatch(/denied/));
  it('finds the program itself on Windows, never the .cmd, which needs a shell', () => {
    expect(findCode({ platform: 'win32', env: {}, where: () => 'D:\\Code\\bin\\code\r\nD:\\Code\\bin\\code.cmd\r\n', exists: (p: string) => /Code\.exe$/.test(p) })).toMatch(/Code\.exe$/);
    expect(findCode({ platform: 'win32', env: {}, where: () => { throw new Error('no'); }, exists: () => false })).toBeNull();
  });
  it('starts the IDE on a folder, at a file and its line, and brings its window forward', async () => {
    const runs: unknown[][] = [], shown: string[] = [], o = { code: 'ide', run: async (...a: unknown[]) => { runs.push(a); }, show: async (d: string) => { shown.push(d); } };
    expect(await openInIde('D:\\bike', 'D:\\bike\\fee.py', 12, o)).toBe(true); expect(await openInIde('D:\\bike', '', undefined, o)).toBe(true);
    expect(runs).toEqual([['ide', ['D:\\bike', '--goto', 'D:\\bike\\fee.py:12']], ['ide', ['D:\\bike']]]); expect(shown).toEqual(['D:\\bike', 'D:\\bike']);
    expect(await openInIde('D:\\bike', '', undefined, { ...o, code: null as unknown as string })).toBe(false); expect(runs).toHaveLength(2);
  });
});

describe('where a start opens', () => {
  const root = (n: string): string => join(home, n), start = (r = root('alarm')): string => startPlace({ file, root: r, tools: all(r) }), key = (n: string): string => all().find((t) => t.name === n)!.key;
  it('is all ghosts at first, and then the page that was open last', () => {
    expect(start()).toBe('/ghosts.html'); for (const [page, at] of [['talk', '/watch.html'], ['arch', '/architecture.html'], ['board', '/backlog.html'], ['ghosts', '/ghosts.html']]) { expect(keepPlace({ page }, { file })).toBeNull(); expect(start()).toBe(at); }
    expect(keepPlace({ page: 'https://evil.example' }, { file })).toMatch(/not known/); expect(keepPlace({ page: 'constructor' }, { file })).toMatch(/not known/); expect(start()).toBe('/ghosts.html');
  });
  it('keeps the tool, also when another project starts it', () => {
    const at = `?tool=${encodeURIComponent(key('bikes'))}`; keepPlace({ page: 'arch', here: true }, { file, root: root('bikes') }); expect([start(root('bikes')), start()]).toEqual(['/architecture.html?here', `/architecture.html${at}`]);
    keepPlace({ page: 'board', tool: key('bikes') }, { file }); expect(start()).toBe(`/backlog.html${at}`); keepPlace({ page: 'board', tool: 'gone' }, { file }); expect(start()).toBe('/backlog.html');
  });
  it('keeps the open chats that are still there, and survives a broken file', () => {
    keepPlace({ page: 'talk', ids: [ID, 'gone-1', 'new:x', 7] }, { file }); expect(start()).toBe(`/watch.html?ids=${ID}`); writeFileSync(join(home, 'mine', 'last.json'), '{'); expect(start()).toBe('/ghosts.html');
  });
});

describe('the API', () => {
  const ask = async (url: string, o: { method?: string; body?: string; headers?: object } = {}): Promise<{ handled: boolean; code: number; body: { ok?: boolean; tools?: T[] } }> => { let code = 0, body = {}; const handled = await ghostsApi({ url, method: o.method ?? 'GET', headers: { host: '127.0.0.1:5173', ...o.headers } }, { root: '', readBody: async () => o.body ?? '', send: (c: number, b: object) => { code = c; body = b; }, options: { home, file, isAlive } }); return { handled, code, body }; };
  it('answers with every tool, and leaves other addresses alone', async () => { expect((await ask('/api/ghosts')).body.tools).toHaveLength(2); expect((await ask('/api/ghostship')).handled).toBe(false); });
  it.each([{ host: 'evil.example' }, { host: '127.0.0.1.evil.example' }, { origin: 'https://evil.example' }, { origin: 'http://127.0.0.1:9' }])('refuses %j', async (headers) => expect(await ask('/api/ghosts', { headers })).toMatchObject({ code: 403, body: { ok: false } }));
  it('gives the feeds of at most three known sessions', async () => { for (const n of [3, 4, 5]) session(n, `cccccccc-${n}`, join(home, 'bikes')); const r = await ask(`/api/ghosts/watch?ids=nobody,${ID},cccccccc-3,cccccccc-4,cccccccc-5`); expect(Object.keys((r.body as { feeds: object }).feeds)).toEqual([ID, 'cccccccc-3', 'cccccccc-4']); });
  it('changes only by POST, and says when a request is broken or unknown', async () => {
    expect((await ask('/api/ghosts/rest')).code).toBe(405); expect((await ask('/api/ghosts/rest', { method: 'POST', body: '{' })).code).toBe(400); expect((await ask('/api/ghosts/x', { method: 'POST' })).code).toBe(404);
    const r = await ask('/api/ghosts/rest', { method: 'POST', body: JSON.stringify({ id: ID }) }); expect(r.body.ok).toBe(true); expect(r.body.tools![1]!.state).toBe('rest');
  });
});

it.each([['d', 0, 1], ['a', 1, 0], ['gone', 1, 1], [null, 9, 2], [null, -1, 0]])('finds the page of %s from page %i', (id, page, is) => { expect(pageOf(['a', 'b', 'c', 'd', 'e', 'f', 'g'], id, page)).toBe(is); expect(pageOf([], id, page)).toBe(0); });
it('puts the most active sessions first', () => {
  const s = (id: string, state: State, live: boolean, since: number): Session => ({ id, state, live, since } as Session);
  expect(active([s('old', 'rest', false, 1), s('ended', 'rest', false, 9), s('open', 'rest', true, 2), s('asks', 'needs', true, 3), s('asks later', 'needs', true, 4), s('works', 'build', true, 1)]).map((x) => x.id)).toEqual(['works', 'asks later', 'asks', 'open', 'ended', 'old']);
});
describe('the track', () => {
  const tools = (n: number, state: State = 'build'): { key: string; state: State }[] => Array.from({ length: n }, (_, i) => ({ key: `t${i}`, state }));
  it('shows the first to arrive and counts the rest', () => { const p = new Queue().places(tools(15), ''); expect(p.build.show.map((t) => t.key)).toEqual(['t0', 't1', 't2']); expect(p.build.more).toHaveLength(15 - LIMIT.build); });
  it('always shows the picked tool, and loses nobody', () => { const p = new Queue().places(tools(6), 't5'); expect(p.build.show.map((t) => t.key)).toEqual(['t0', 't1', 't5']); expect([...p.build.show, ...p.build.more]).toHaveLength(6); });
  it('sends a tool that comes back to the end of the queue', () => { const q = new Queue(), l = tools(3); q.places(l, ''); q.places([{ key: 't0', state: 'test' }, l[1]!, l[2]!], ''); expect(q.places(l, '').build.show.map((t) => t.key)).toEqual(['t1', 't2', 't0']); });
  it.each(['read', 'build', 'test', 'needs'] as const)('drives to %s from anywhere on the lap, and stays there', (st) => {
    for (const from of [0, .2, .4, .6, .8, .99]) { const k = { ...newRunner(false), t: from }; for (let i = 0; i < 60 * 12; i++) move(k, st, 0, 1 / 60); expect(k.t).toBeGreaterThan(ZONE[st][0] - .02); expect(k.t).toBeLessThan(ZONE[st][1] + .02); }
  });
  it.each([[1200, 720], [1493, 1048], [2200, 700], [500, 900], [0, 0]])('fills a place of %i by %i, with its zones in order', (w, h) => {
    lay(w, h); expect(W).toBeGreaterThanOrEqual(1200); expect(H).toBeGreaterThanOrEqual(720); if (w) expect(Math.abs(W / H - w / h)).toBeLessThan(.02); const z = [ZONE.needs, ZONE.read, ZONE.build, ZONE.test].flat(); expect(z).toEqual([...z].sort((a, b) => a - b)); lay(1200, 720);
  });
  it('goes there at once when animations are off', () => { const k = newRunner(true); move(k, 'test', 0, .016, true); expect(k).toMatchObject({ m: 0, t: ZONE.test[1] }); });
});
