import { afterEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
// @ts-expect-error plain JavaScript without types
import { asksIn, removeTalk, sayToTalk, startTalk, stopTalk, talksOf } from '../dev/talk.mjs';
// @ts-expect-error plain JavaScript without types
import { decide, leave, stop } from '../dev/chat.mjs';

type M = { from: string; to: string; text: string; failed?: boolean };
type T = { id: string; state: string; messages: M[]; members: Record<string, { name: string; session: string; asks: { rid: string; title: string }[] }> };
const claude = [process.execPath, resolve('test/fake-claude.mjs')], dirs: string[] = [], files: string[] = [];
const OLD = '22222222-2222-4222-8222-222222222222';
function world() {
  const dir = mkdtempSync(join(tmpdir(), 'gc-talk-')), file = join(dir, 'talks.json'), named: string[] = []; dirs.push(dir); files.push(file);
  const tool = (key: string, name: string, ids: string[] = []) => { const folder = join(dir, key); mkdirSync(folder); return { key, name, folder, sessions: ids.map((id, i) => ({ id, since: i + 1 })) }; };
  const tools = [tool('a', 'Bike Share'), tool('b', 'Lock Firmware', [OLD]), tool('c', 'Route Planner', ['bad0'])];
  return { dir, file, named, tools, of: { tools, file, how: { claude }, name: (_: string, n: string) => { named.push(n); return true; } } };
}
const talk = (file: string): T => talksOf({ file }).at(-1);
const until = async (file: string, ok: (t: T) => boolean): Promise<T> => { for (let i = 0; i < 400; i++) { const t = talk(file); if (t && ok(t)) return t; await new Promise((r) => setTimeout(r, 25)); } throw new Error(JSON.stringify(talk(file))); };
const over = (file: string) => until(file, (t) => t.state !== 'running');
const start = (w: ReturnType<typeof world>, question: string, ask = ['b', 'c'], more: object = {}) => { const r = startTalk({ from: 'a', ask, question, ...more }, w.of); expect(r.hint).toBeUndefined(); return r.id as string; };
const lines = (t: T) => t.messages.map((m) => `${m.from}>${m.to}: ${m.text}`);
afterEach(async () => {
  for (const file of files.splice(0)) for (const t of talksOf({ file }) as T[]) { stopTalk({ id: t.id }); for (const m of Object.values(t.members)) if (m.session) { stop(m.session); for (let i = 0; i < 100 && (await leave(m.session)); i++) await new Promise((r) => setTimeout(r, 25)); } }
  for (const d of dirs.splice(0)) await rm(d, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
});

describe('a talk at the camp', () => {
  it('passes the questions on, brings the answers back, and ends with a proposal for you', async () => {
    const w = world(); start(w, 'why does unlock fail?'); const t = await over(w.file), l = lines(t);
    expect(t.state).toBe('done');
    expect(l.slice(0, 4)).toEqual(['you>a: why does unlock fail?', 'a>: I know my side.', 'a>b: how long?', 'a>c: how long?']);
    expect(l).toContain(`b>a: I remember ${OLD}.`); // A copy of its latest chat
    expect(l).toContain('c>a: I start fresh.'); // That one could not be copied
    expect(l.at(-1)).toBe(`a>you: Proposal from: I remember ${OLD}. I start fresh.`);
    expect(new Set(Object.values(t.members).map((m) => m.session)).size).toBe(3);
    expect(Object.values(t.members).map((m) => m.session)).not.toContain(OLD);
    expect(w.named).toContain('Camp: why does unlock fail?');
    // What you add afterwards goes to the one who leads, and a later talk never copies a copy
    expect(sayToTalk({ id: t.id, text: 'keep it short' }, w.of)).toBeNull(); expect(lines(await over(w.file)).slice(-2)).toEqual(['you>a: keep it short', 'a>you: Heard: keep it short']);
    w.tools[1]!.sessions.push({ id: t.members.b!.session, since: 99 }); start(w, 'again?', ['b']); expect(lines(await over(w.file))).toContain(`b>a: I remember ${OLD}.`);
  });
  it('starts each from a new chat when you ask for that', async () => { const w = world(); start(w, 'q', ['b'], { memory: false }); expect(lines(await over(w.file))).toContain('b>a: I start fresh.'); });
  it('asks them your question when the one who leads asks nobody', async () => { const w = world(); start(w, 'plan it [nobody]', ['b']); expect(lines(await over(w.file))).toContain('a>b: plan it [nobody]'); });
  it('lets it ask only a few times', async () => { const w = world(); start(w, 'dig [more]', ['b']); const t = await over(w.file); expect(t.messages.filter((m) => m.from === 'a' && m.to === 'b')).toHaveLength(3); expect(t.messages.at(-1)!.to).toBe('you'); });
  it('shows a change one of them wants to make, and waits for your answer', async () => {
    const w = world(); start(w, 'fix it [change]', ['b']); const t = await until(w.file, (x) => !!x.members.b?.asks.length); expect(t.members.b!.asks[0]!.title).toBe('Change a.js?');
    expect(decide({ id: t.members.b!.session, rid: t.members.b!.asks[0]!.rid, allow: false })).toBeNull(); expect(lines(await over(w.file))).toContain('b>a: Change refused.');
  });
  it('goes on when one of them cannot answer', async () => { const w = world(); start(w, 'try [fail]', ['b']); const t = await over(w.file); expect(t.state).toBe('done'); expect(t.messages.find((m) => m.failed)!.text).toBe('Could not answer: Limit reached'); });
  it('stops everybody, can be taken up again, and is forgotten only when it rests', async () => {
    const w = world(), id = start(w, 'slow [wait]', ['b']); await until(w.file, (t) => t.messages.some((m) => m.to === 'b'));
    expect(removeTalk({ id }, w.of)).toBe('Stop it first.'); expect(stopTalk({ id })).toBeNull(); expect(talk(w.file).state).toBe('stopped');
    await new Promise((r) => setTimeout(r, 600)); expect(talk(w.file).messages.filter((m) => m.from === 'b')).toEqual([]);
    expect(sayToTalk({ id, text: 'just you' }, w.of)).toBeNull(); expect(lines(await over(w.file)).at(-1)).toBe('a>you: Heard: just you');
    expect(removeTalk({ id }, w.of)).toBeNull(); expect(talksOf({ file: w.file })).toEqual([]);
  });
  it('runs two at most', async () => { const w = world(); start(w, 'one [wait]', ['b']); start(w, 'two [wait]', ['b']); expect(startTalk({ from: 'a', ask: ['b'], question: 'three' }, w.of).hint).toMatch(/2 talks are running/); });
  it('says what is missing', () => {
    const w = world();
    for (const [body, hint] of [[{}, /who starts/], [{ from: 'a', ask: ['a', 'zz'] }, /should ask/], [{ from: 'a', ask: ['b'], question: ' ' }, /about/], [{ from: 'a', ask: ['b'], question: 'x'.repeat(4001) }, /under 4000/]] as const) expect(startTalk(body, w.of).hint).toMatch(hint);
    expect(sayToTalk({ id: 'no', text: 'hi' }, w.of)).toBe('That talk is gone.');
  });
  it('shows a talk left running by a server that is gone as stopped', () => { const w = world(); writeFileSync(w.file, JSON.stringify([{ id: 'old', at: 1, question: 'q', from: 'a', ask: ['b'], members: {}, messages: [], state: 'running', pid: 999999 }])); expect(talk(w.file).state).toBe('stopped'); });
});

it('reads the questions out of a reply, with the lines that go on with them', () => {
  const others = [{ key: 'b', name: 'Lock' }, { key: 'c', name: 'Lock Firmware' }];
  expect(asksIn('Here is what I know.\n\n@Lock Firmware: how long?\nIn seconds.\n\n- **@Lock**: and you?\n\nThat is all. Mail me @home: never.', others)).toEqual({ said: 'Here is what I know.\n\nThat is all. Mail me @home: never.', asks: [['c', 'how long?\nIn seconds.'], ['b', 'and you?']] });
  expect(asksIn('@Lockers: no such one', others).asks).toEqual([]);
});
