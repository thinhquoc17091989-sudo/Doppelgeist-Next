import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
// @ts-expect-error plain JavaScript without types
import { addItem, briefOf, changeItem, handOver, keyOf, missing, moveItem, readBacklog, readItem, removeItem } from '../dev/backlog.mjs';
// @ts-expect-error plain JavaScript without types
import { board, boardAct, standing, withProjects } from '../dev/board.mjs';
// @ts-expect-error plain JavaScript without types
import { findNode, hasTool, installTool, ownTool, refreshTool } from '../dev/backlog-tool.mjs';
// @ts-expect-error plain JavaScript without types
import { chatOf, endChats } from '../dev/chat.mjs';
// @ts-expect-error plain JavaScript without types
import { archOf, closeProjects, projectUrl } from '../dev/projects.mjs';
// @ts-expect-error plain JavaScript without types
import { ghostsApi } from '../dev/ghosts.mjs';

let home = '', dir = '', bikes = '';
type I = { id: string; title: string; lane: string; order: number; key: string; fresh: boolean; [k: string]: unknown };
const claude = [process.execPath, join(__dirname, 'fake-claude.mjs')], PNG = { type: 'image/png', data: Buffer.from('x').toString('base64') };
const add = (o: object, more: object = {}): I => addItem(o, { folder: bikes, dir, ...more });
const lanes = (lane: string): string[] => (readBacklog(dir) as I[]).filter((i) => i.lane === lane).map((i) => i.title);
const tool = (sessions: object[] = []): object => ({ key: keyOf(bikes), folder: bikes, name: 'bikes', look: 'lantern', hidden: false, sessions });
const act = (what: string, b: object, sessions: object[] = [], more: object = {}): Promise<{ hint?: string; id?: string; text?: string }> => boardAct(what, b, { tools: [tool(sessions)], dir, home, claude, ...more });
beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'backlog-')); dir = join(home, 'backlog'); bikes = join(home, 'bikes'); mkdirSync(bikes); });
afterEach(async () => { endChats(); await new Promise((r) => setTimeout(r, 60)); rmSync(home, { recursive: true, force: true, maxRetries: 8, retryDelay: 50 }); });

describe('an item', () => {
  it('keeps its background, and nothing it does not know', () => {
    const i = add({ title: ' Bell\n rings twice ', kind: 'bug', steps: 'Lock it\n\nRide', rejected: ['A', { what: 'B', why: 'slow' }, {}], evil: 1, folder: 'elsewhere' });
    expect(readItem(i.id, dir)).toMatchObject({ title: 'Bell rings twice', kind: 'bug', steps: ['Lock it', 'Ride'], rejected: [{ what: 'A', why: '' }, { what: 'B', why: 'slow' }], folder: bikes }); expect(readFileSync(join(dir, `${i.id}.json`), 'utf8')).not.toContain('evil'); expect(add({ title: ' ' })).toBeNull();
  });
  it('is never read or removed outside the backlog', () => { writeFileSync(join(home, 'x.json'), '{}'); for (const id of ['../x', '..\\x', '', '../../x']) { expect(readItem(id, dir)).toBeNull(); expect(removeItem(id, dir)).toBe(false); } expect(existsSync(join(home, 'x.json'))).toBe(true); });
  it('leaves a broken file out', () => { add({ title: 'A' }); writeFileSync(join(dir, `${'a'.repeat(36)}.json`), '{'); expect(readBacklog(dir)).toHaveLength(1); });
  it('moves before another one, to the end, and to another tool', () => {
    const [a, , c] = ['A', 'B', 'C'].map((title) => add({ title }, { lane: 'next' })); moveItem(c!.id, 'next', { before: a!.id, dir }); expect(lanes('next')).toEqual(['C', 'A', 'B']); moveItem(c!.id, 'next', { dir }); expect(lanes('next')).toEqual(['A', 'B', 'C']);
    moveItem(a!.id, 'idea', { folder: join(home, 'alarm'), dir }); expect(readItem(a!.id, dir)).toMatchObject({ key: keyOf(join(home, 'alarm')), lane: 'idea' }); expect(moveItem(a!.id, 'nowhere', { dir })).toBeNull();
  });
  it('says what it misses, and a change keeps the title it had when that is emptied', () => { const i = add({ title: 'Bell', kind: 'bug' }); expect(missing(i)).toBe('how to make it happen'); expect(missing(changeItem(i.id, { steps: ['Ride'], title: '' }, dir))).toBe(''); expect(readItem(i.id, dir).title).toBe('Bell'); });
  it('tells a new session everything, and to check that it still fits', () => {
    const i = add({ title: 'Share a ride', want: 'Two bikes', rejected: [{ what: 'A code', why: 'too slow' }], open: ['One comes back?'] }, { now: Date.now() - 20 * 864e5 }), t = briefOf(i);
    for (const x of ['Idea: Share a ride', 'What I want: Two bikes', '- A code (too slow)', 'ask me:\n- One comes back?', 'written 20 days ago', 'still fits']) expect(t).toContain(x); expect(briefOf(add({ title: 'B', kind: 'bug' }))).toContain('Not written down yet: how to make it happen');
  });
});

describe('where an item stands', () => {
  const i = { lane: 'run', sessions: [{ id: 's1', at: 0 }] }, no = { busy: false, asks: [], note: '' }, s = (o: object): object[] => [{ id: 's1', state: 'build', steps: ['Read a'], said: 'Hello', question: null, ...o }];
  it.each([['build', {}, no, 'run', false], ['needs', { question: { text: '?' } }, no, 'run', true], ['needs', {}, no, 'check', false], ['rest', {}, no, 'check', false], ['rest', {}, { ...no, busy: true }, 'run', false], ['rest', {}, { ...no, asks: [{}] }, 'run', true]])('%s %j', (state, o, chat, lane, asks) => expect(standing(i, s({ state, ...o }), () => chat)).toMatchObject({ lane, asks }));
  it('has to be checked when its session is gone', () => expect(standing(i, [], () => no)).toMatchObject({ lane: 'check', known: false, said: expect.stringMatching(/week old/) }));
});

describe('the board', () => {
  it('gives an item to a session with its background and pictures, and follows it', async () => {
    const { id } = await act('add', { key: keyOf(bikes), item: { title: 'run' }, pictures: [PNG] }), r = await act('start', { id, mode: 'ask' }); expect(r.hint).toBeUndefined(); expect(chatOf(r.id!).mine).toBe(true); expect(readItem(id, dir)).toMatchObject({ lane: 'run', sessions: [{ id: r.id }] }); expect(await act('start', { id })).toMatchObject({ hint: expect.stringMatching(/already/) }); expect(await act('move', { id, lane: 'idea' })).toMatchObject({ hint: expect.stringMatching(/working on it/) });
    await expect.poll(() => chatOf(r.id!).note, { timeout: 10_000 }).toMatch(/^1 picture, Idea: run/); // What the session was given
  });
  it('starts nothing in a folder that is gone, and leaves the item where it was', async () => { const i = add({ title: 'A' }, { folder: join(home, 'gone'), lane: 'next' }); expect((await act('start', { id: i.id })).hint).toMatch(/gone/); expect(readItem(i.id, dir).lane).toBe('next'); });
  it('gives a session it starts the tool, without writing to the person’s settings', () => {
    const node = findNode()!, [flag, json] = ownTool({ home, node }); expect(flag).toBe('--mcp-config'); const s = JSON.parse(json!).mcpServers['doppelgeist-backlog']; expect(s.command).toBe(node); expect(existsSync(s.args[0])).toBe(true); expect(existsSync(join(home, '.claude.json'))).toBe(false);
    expect(ownTool({ home, node: null })).toEqual([]); expect(findNode({ path: ['.', 'bin'].join(delimiter), exists: () => true })).toBeNull(); // Never one from the folder it works in
    writeFileSync(join(home, '.claude.json'), JSON.stringify({ mcpServers: { 'doppelgeist-backlog': {} } })); expect(ownTool({ home, node })).toEqual([]);
  });
  it('shows a folder that only has items left', () => { add({ title: 'A' }, { folder: join(home, 'old') }); expect(board({ tools: [tool()], settings: { tools: {} }, looks: ['x'], dir, home }).tools.map((t: { name: string }) => t.name)).toEqual(['bikes', 'old']); });
  it('asks the chat an item came from, or a new one, only when it can save the answer', async () => {
    const i = add({ title: 'Bell', kind: 'bug' }, { chat: 'chat-1' }), s = [{ id: 'chat-1', live: false, state: 'rest', steps: [], title: 'Bells' }]; expect(await act('ask', { id: i.id }, s)).toEqual({ id: 'chat-1' }); // A session run here has the tool already
    expect((await act('save', { session: 'chat-2' }, [{ ...s[0], id: 'chat-2', live: true }])).hint).toMatch(/Turn it on|turn it on/); writeFileSync(join(home, '.claude.json'), JSON.stringify({ mcpServers: { 'doppelgeist-backlog': {} } }));
    expect(await act('ask', { id: i.id }, s)).toEqual({ id: 'chat-1' }); expect((await act('talk', { id: i.id }, s)).id).not.toBe('chat-1'); expect((await act('ask', { id: i.id })).hint).toMatch(/Talk it through/); expect(readItem(i.id, dir).lane).toBe('idea');
    expect((await act('save', { session: 'chat-2' }, [{ ...s[0], id: 'chat-2', live: true }])).text).toMatch(/add_to_backlog/);
  });
  it('is open to this computer’s own page only', async () => {
    const ask = async (url: string, method: string, body: object, headers: object = {}): Promise<number> => { let code = 0; await ghostsApi({ url, method, headers: { host: '127.0.0.1:1', ...headers } }, { root: '', readBody: async () => JSON.stringify(body), send: (c: number) => { code = c; }, options: { home: join(home, 'none'), file: join(home, 'g.json'), backlog: { dir, home } } }); return code; };
    const i = add({ title: 'A' }); expect(await ask('/api/ghosts/backlog', 'GET', {}, { origin: 'https://evil.example' })).toBe(403); expect(await ask('/api/ghosts/backlog/delete', 'POST', { id: i.id }, { origin: 'null' })).toBe(403); expect(await ask('/api/ghosts/backlog/delete', 'GET', { id: i.id })).toBe(405); expect(readItem(i.id, dir)).not.toBeNull(); expect(await ask('/api/ghosts/backlog/delete', 'POST', { id: i.id })).toBe(200); expect(readItem(i.id, dir)).toBeNull(); expect(await ask('/api/ghosts/backlog/nothing', 'POST', { id: i.id })).toBe(200); expect(await ask('/api/ghosts/backlog/picture/..%2Fx', 'GET', {})).toBe(405);
  });
});

describe('architecture', () => {
  it('knows whether a project has one, and writes nothing to find out', () => {
    expect(archOf(bikes)).toBe('no'); expect(readdirSync(bikes)).toEqual([]); writeFileSync(join(bikes, 'proposals.md'), '# Nothing proposed'); expect(archOf(bikes)).toBe('no'); writeFileSync(join(bikes, 'proposals.md'), '# bikes\n```mermaid\nflowchart TD\n```'); expect(archOf(bikes)).toBe('check'); mkdirSync(join(bikes, 'architecture', 'a'), { recursive: true }); expect(archOf(bikes)).toBe('check'); writeFileSync(join(bikes, 'architecture', 'a', 'b.md'), ''); expect(archOf(bikes)).toBe('on');
  });
  it('has a session draw the first map, as an item that is done once the map is approved', async () => {
    const key = keyOf(bikes), r = await act('map', { key, how: 'code' }); expect(r.id).toBeTruthy(); expect(readdirSync(bikes)).toEqual(['.doppel']); expect(readFileSync(join(bikes, '.doppel', 'ai', 'map-architecture.md'), 'utf8')).toContain('proposals.md'); expect((await act('map', { key })).hint).toMatch(/already/);
    expect(withProjects([tool()], { dir })[0].project).toMatchObject({ arch: 'no', drawing: true }); mkdirSync(join(bikes, 'architecture')); writeFileSync(join(bikes, 'architecture', 'bikes.md'), '# bikes'); const b = board({ tools: [tool()], settings: { tools: {} }, looks: ['x'], dir, home }); expect(b.items.map((i: I) => [i.title, i.lane])).toEqual([['Draw the architecture', 'done']]);
  });
  it('adds nothing when you draw it yourself, and Kiro’s files only when asked', async () => { await act('map', { key: keyOf(bikes), how: 'self' }); expect(readdirSync(bikes)).toEqual([]); await act('map', { key: keyOf(bikes), how: 'self', kiro: true }); expect(existsSync(join(bikes, '.kiro', 'steering', 'architecture.md'))).toBe(true); });
  it('serves another project’s page once, and its own as it is', async () => {
    let n = 0; const start = async (o: { root: string }): Promise<object> => { n++; return { url: `http://x/${o.root === bikes}`, close: async () => { n = -1; } }; }; expect(await projectUrl(bikes, { root: bikes, start })).toBe('./'); expect([await projectUrl(bikes, { root: home, start }), await projectUrl(bikes, { start })]).toEqual(['http://x/true', 'http://x/true']); expect(n).toBe(1); await closeProjects(); expect(n).toBe(-1); await expect(projectUrl(join(home, 'gone'), { start })).rejects.toThrow(/gone/);
  });
});

describe('the tool a session saves with', () => {
  /** Runs the tool the way Claude Code does, with a home of its own. */
  const talk = async (script: string, ...ask: object[]): Promise<{ result?: { content?: { text: string }[]; isError?: boolean; tools?: { name: string }[] }; error?: object }[]> => {
    const p = spawn(process.execPath, [script], { cwd: home, env: { ...process.env, HOME: home, USERPROFILE: home, CLAUDE_PROJECT_DIR: bikes, CLAUDE_CODE_SESSION_ID: 'chat-9' } }), out: object[] = []; createInterface({ input: p.stdout }).on('line', (l) => { out.push(JSON.parse(l)); });
    p.stdin.write(`not json\n${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`); ask.forEach((a, id) => p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, ...a })}\n`)); p.stdin.end(); await new Promise((r) => p.once('close', r)); return out;
  };
  const use = (name: string, a: object = {}): object => ({ method: 'tools/call', params: { name, arguments: a } }), own = (): string => join(home, '.doppelgeist', 'backlog');
  it('saves items as new, with the chat they came from, lists them, and completes one', async () => {
    const r = await talk(join(__dirname, '..', 'mcp', 'backlog.mjs'), { method: 'initialize', params: { protocolVersion: '2025-06-18' } }, { method: 'tools/list' }, use('add_to_backlog', { items: [{ title: 'Bell', kind: 'bug' }, { title: '' }] }), use('list_backlog'), use('add_to_backlog', { items: [] }), use('nothing'), { method: 'resources/list' });
    expect(r[0]).toMatchObject({ result: { protocolVersion: '2025-06-18' } }); expect(r[1]!.result!.tools!.map((t) => t.name)).toEqual(['add_to_backlog', 'list_backlog', 'update_backlog_item']); expect(r[2]!.result!.content![0]!.text).toMatch(/Saved 1 item .*Missing: how to make it happen/s); expect(r[3]!.result!.content![0]!.text).toContain('Bell'); expect([r[4]!.result!.isError, r[5]!.result!.isError]).toEqual([true, true]); expect(r[6]!.error).toBeTruthy();
    const [i] = readBacklog(own()) as I[]; expect(i).toMatchObject({ title: 'Bell', fresh: true, chat: 'chat-9', key: keyOf(bikes) }); const other = addItem({ title: 'Not yours' }, { folder: home, dir: own() }) as I;
    const u = await talk(join(__dirname, '..', 'mcp', 'backlog.mjs'), use('update_backlog_item', { id: i!.id, steps: ['Ride'] }), use('update_backlog_item', { id: other.id, title: 'x' })); expect(u[0]!.result!.isError).toBeUndefined(); expect(u[1]!.result!.isError).toBe(true); expect(readItem(i!.id, own())).toMatchObject({ steps: ['Ride'], title: 'Bell' });
  });
  it('is added through Claude Code itself, works from its own copy, and is refreshed later', async () => {
    const runs: string[][] = [], run = (exe: string, a: string[]): object => { runs.push([exe, ...a]); return { status: 0 }; }; expect(hasTool({ home })).toBe(false); refreshTool({ home }); expect(existsSync(join(home, '.doppelgeist'))).toBe(false);
    expect(installTool({ home, claude: 'claude.exe', run })).toBeNull(); const copy = join(home, '.doppelgeist', 'tool', 'mcp', 'backlog.mjs'); expect(runs[1]).toEqual(['claude.exe', 'mcp', 'add', '--scope', 'user', 'doppelgeist-backlog', '--', 'node', copy]);
    expect((await talk(copy, use('list_backlog')))[0]!.result!.content![0]!.text).toMatch(/empty/); writeFileSync(join(home, '.claude.json'), JSON.stringify({ mcpServers: { 'doppelgeist-backlog': {} } })); writeFileSync(copy, 'old'); refreshTool({ home }); expect(readFileSync(copy, 'utf8')).not.toBe('old');
    expect(installTool({ home: join(home, 'b'), claude: null, run })).toMatch(/not found/); expect(installTool({ home: join(home, 'b'), claude: 'c', run: () => ({ status: 1, stderr: 'denied' }) })).toMatch(/Node/);
  });
  it('does not lose an item when several are saved at once', () => { const l = Array.from({ length: 30 }, (_, n) => add({ title: `T${n}` })); handOver(l[3]!.id, 's', { dir }); expect(readBacklog(dir)).toHaveLength(30); expect(readdirSync(dir).every((f) => f.endsWith('.json'))).toBe(true); });
});

describe('sending an item to a session that exists', () => {
  const old = (o: object = {}): object => ({ id: '11111111-2222-3333-4444-555555555555', title: 'Bell work', app: 'claude-vscode', state: 'rest', live: false, since: 1, last: 1, steps: [], said: 'Old words', question: null, model: 'claude-opus-5-6', effort: 'high', mode: 'auto', ...o });
  const ID = '11111111-2222-3333-4444-555555555555';

  it('offers the tool’s sessions on the board, each with how it works', () => {
    add({ title: 'A' }); const [t] = board({ tools: [tool([old(), old({ id: 'b', live: true, mode: 'default' })])], settings: { tools: {} }, looks: ['lantern'], dir, home }).tools;
    expect(t.to).toMatchObject([{ id: ID, mode: 'auto', mine: false, elsewhere: false, model: 'claude-opus-5-6', effort: 'high' }, { id: 'b', mode: 'ask', elsewhere: true }]);
  });
  it('goes on in a closed session with the mode it had', async () => {
    const i = add({ title: 'Bell' }), r = await act('start', { id: i.id, session: ID, mode: 'ask' }, [old()]); expect(r).toEqual({ id: ID }); expect(chatOf(ID)).toMatchObject({ mine: true, mode: 'auto' }); expect(readItem(i.id, dir)).toMatchObject({ lane: 'run', sessions: [{ id: ID }] });
  });
  it('leaves a running one as it is', async () => {
    const first = add({ title: 'One' }), r = await act('start', { id: first.id, mode: 'ask' }), second = add({ title: 'Two' });
    expect(await act('start', { id: second.id, session: r.id, mode: 'auto' }, [old({ id: r.id, live: true })])).toEqual({ id: r.id }); expect(chatOf(r.id!).mode).toBe('ask');
  });
  it('gives the words to paste for one that is open elsewhere, and waits for the paste', async () => {
    const i = add({ title: 'Bell' }, { pictures: [PNG] }), there = old({ live: true });
    expect((await act('start', { id: i.id, session: ID }, [there])).hint).toMatch(/somewhere else/); expect(readItem(i.id, dir).lane).toBe('idea');
    const r = await act('start', { id: i.id, session: ID, copy: true }, [there]); expect(r.text).toContain('Idea: Bell'); expect(r.text).toMatch(/Look at this picture:\n.*pictures.*\.png$/); expect(chatOf(ID).mine).toBe(false);
    const later = Date.now() + 60_000, kept = readItem(i.id, dir); expect(standing(kept, [there], chatOf, later)).toMatchObject({ lane: 'run', paste: true, step: 'Waiting for you to paste it there', said: '' });
    expect(standing(kept, [old({ live: true, last: later })], chatOf, later)).toMatchObject({ lane: 'check', paste: false });
    expect(await act('move', { id: i.id, lane: 'next' }, [there])).toEqual({}); expect(readItem(i.id, dir).lane).toBe('next');
  });
  it('sends to no session of another tool', async () => { const i = add({ title: 'A' }); expect((await act('start', { id: i.id, session: 'nobody' }, [old()])).hint).toMatch(/gone/); });
});
