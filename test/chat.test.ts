import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
// @ts-expect-error plain JavaScript without types
import { askOf, chatOf, withWaiting, picturesOf, decide, findClaude, leave, say, setMode, stop, withChats, yieldTo } from '../dev/chat.mjs';
// @ts-expect-error plain JavaScript without types
import { savePictures } from '../dev/ghosts.mjs';

type R = { id?: string; hint?: string };
type C = { mine: boolean; busy: boolean; note: string; asks: { rid: string; title?: string; detail?: string }[] };
const claude = [process.execPath, resolve('test/fake-claude.mjs')], folder = resolve('test'), ids: string[] = [];
const tell = (text: string, o: object = {}): string => { const r: R = say({ folder, text, ...o }, { claude }); expect(r.hint).toBeUndefined(); ids.push(r.id!); return r.id!; };
const until = async (id: string, ok: (c: C) => boolean): Promise<C> => { for (let i = 0; i < 200; i++) { const c: C = chatOf(id); if (ok(c)) return c; await new Promise((r) => setTimeout(r, 25)); } throw new Error(JSON.stringify(chatOf(id))); };
afterEach(async () => { for (const id of ids.splice(0)) { stop(id); if (chatOf(id).mine) await until(id, (c) => !c.busy || !c.mine); await leave(id); } });

describe('chatting with a session', () => {
  it('starts one, and sends the next message to the same one', async () => { const id = tell('hi'); await until(id, (c) => c.mine && !c.busy); expect(tell('more', { id, live: true })).toBe(id); });
  it('never touches a session that is open elsewhere, and starts nothing without a message or a folder', () => {
    expect(say({ id: 'x', folder, live: true, text: 'hi' }, { claude }).hint).toMatch(/open somewhere else/); expect(say({ folder, text: ' ' }, { claude }).hint).toMatch(/message/); expect(say({ folder: join(folder, 'none'), text: 'hi' }, { claude }).hint).toMatch(/is gone/); expect(say({ folder, text: 'hi' }, { claude: [null] }).hint).toMatch(/not found/);
  });
  it.each([[true, 'allow'], [false, 'deny'], ['yes', 'deny']])('a command waits for you; %s means %s', async (allow, behavior) => {
    const id = tell('run'), c = await until(id, (x) => x.asks.length > 0); expect(c.asks[0]).toMatchObject({ title: 'Run this command?', detail: 'rm x' });
    expect(withChats([{ id, state: 'build', question: null }]).find((s: { id: string }) => s.id === id)).toMatchObject({ state: 'needs', chat: true }); expect(decide({ id, rid: c.asks[0]!.rid, allow })).toBeNull(); expect(JSON.parse((await until(id, (x) => !!x.note)).note)).toMatchObject({ behavior });
    expect(decide({ id, rid: c.asks[0]!.rid, allow: true })).toMatch(/not ask/);
  });
  it('answers a question by the option you chose or in your words, and not half', async () => {
    const id = tell('ask'), rid = (await until(id, (x) => x.asks.length > 0)).asks[0]!.rid; expect(decide({ id, rid, allow: true, answers: [[]] })).toMatch(/every question/); decide({ id, rid, allow: true, answers: [[1, 'maybe']] });
    expect(JSON.parse((await until(id, (x) => !!x.note)).note).updatedInput.answers).toEqual({ 'Red?': 'No, maybe' });
  });
  it('stops, and leaves only when it is not working', async () => { const id = tell('long'); expect(await leave(id)).toMatch(/Stop it first/); stop(id); expect((await until(id, (c) => !c.busy)).note).toBe(''); expect(await leave(id)).toBeNull(); expect(chatOf(id).mine).toBe(false); });
  it('says why it stopped', async () => { expect((await until(tell('crash'), (c) => !c.mine)).note).toBe('Not logged in'); expect((await until(tell('limit'), (c) => !!c.note)).note).toBe('Limit reached'); });
});

it('lets go of a session that was opened elsewhere, after its turn', async () => {
  const id = tell('long'), other = { id, pid: 1, app: 'claude-vscode' }; yieldTo([{ ...other, app: 'sdk-cli' }, { ...other, id: 'x' }]); expect(chatOf(id)).toMatchObject({ mine: true, later: false }); yieldTo([other]); expect(chatOf(id).mine).toBe(true); stop(id); await until(id, (c) => !c.mine);
  const b = tell('hi'); await until(b, (c) => !c.busy); yieldTo([{ ...other, id: b }]); expect(say({ id: b, folder, text: 'more' }, { claude }).hint).toMatch(/One moment/); await until(b, (c) => !c.mine);
});

describe('a session begun here', () => {
  const titled = async (id: string): Promise<{ description: string; persist: boolean }[]> => { tell('titles', { id }); return JSON.parse((await until(id, (c) => !!c.note && !c.busy)).note); };
  it('names itself, once, from the first message that says enough', async () => {
    const id = tell('hi'); await until(id, (c) => !c.busy); expect(await titled(id)).toEqual([]);
    tell('count the late return fee in one place only', { id }); await until(id, (c) => !c.busy); tell('and add a test for nine minutes late, please', { id }); await until(id, (c) => !c.busy);
    const all = await titled(id); expect(all).toHaveLength(1); expect(all[0]).toMatchObject({ persist: true }); expect(all[0]!.description).toContain('count the late return fee'); expect(all[0]!.description).toContain('4 words or fewer');
  });
  it('leaves the session of the architecture requests, and one gone on with, as they are named', async () => {
    const a = tell('draw what is inside the rides block', { design: true }); await until(a, (c) => !c.busy); expect(await titled(a)).toEqual([]);
    const b: R = say({ id: '11111111-1111-4111-8111-111111111111', folder, text: 'go on with the late return fee' }, { claude }); ids.push(b.id!); await until(b.id!, (c) => !c.busy); expect(await titled(b.id!)).toEqual([]);
  });
});

describe('a message sent while it works', () => {
  it('is shown at once, and read before the session starts anew with another mode', async () => {
    const id = tell('long'); expect(withWaiting(id, [])).toEqual([]); tell('and this', { id }); expect(withWaiting(id, [{ kind: 'you', at: 0, text: 'long' }])).toMatchObject([{ text: 'long' }, { kind: 'you', text: 'and this', waits: true }]);
    expect(withWaiting(id, [{ kind: 'you', at: Date.now(), text: 'and this' }])).toHaveLength(1); await setMode(id, 'auto'); expect(chatOf(id).mine).toBe(true); stop(id); expect((await until(id, (c) => c.note === 'read and this')).mine).toBe(true); expect(withWaiting(id, [])).toEqual([]);
  });
  it('is given back when the session ends before it read it', async () => { const id = tell('long'); tell('and this', { id }); tell('die', { id }); expect((await until(id, (c) => !c.mine)).note).toMatch(/not read this yet, send it again: “and this”/); });
});

describe('auto', () => {
  const how = async (id: string): Promise<string> => (await until(id, (c) => !!c.note)).note;
  it.each([[undefined, 'manual, asks'], ['ask', 'manual, asks'], ['bypassPermissions', 'manual, asks'], ['auto', 'auto']])('%s starts it as %s', async (mode, is) => expect(await how(tell('mode', { mode }))).toBe(is));
  it('changes while it works, without ending the session: the rules that make it ask go and come', async () => {
    const id = tell('hi'); await until(id, (c) => !c.busy); expect(await setMode(id, 'auto')).toBeNull(); expect(chatOf(id)).toMatchObject({ mine: true, later: false }); expect(await how(tell('mode', { id }))).toBe('auto');
    tell('long', { id }); expect(await setMode(id, 'ask')).toBeNull(); expect(chatOf(id)).toMatchObject({ mine: true, busy: true, later: false }); stop(id); await until(id, (c) => !c.busy); tell('mode', { id }); expect((await until(id, (c) => c.note !== 'stopped' && !!c.note)).note).toBe('manual, asks');
  });
  it('asks from now on even while a new start is waiting for the turn to end', async () => {
    const id = tell('long', { mode: 'auto', model: 'opus' }); await setMode(id, 'auto', {}); expect(chatOf(id)).toMatchObject({ busy: true, later: true }); await setMode(id, 'ask', {}); tell('mode', { id }); stop(id); expect((await until(id, (c) => !c.mine)).note).toBe('manual, asks');
  });
  it('does not go on when it cannot be told to ask', async () => { const id = tell('long', { model: 'fable' }); expect((await until(id, (c) => !c.mine)).note).toMatch(/could not be told to ask/); });
  it('keeps asking when Auto cannot be had, and says so', async () => {
    const id = tell('hi', { model: 'haiku' }); await until(id, (c) => !c.busy); expect(await setMode(id, 'auto', { model: 'haiku' })).toMatch(/Auto is not available/); expect(chatOf(id).note).toMatch(/asks you/); expect(await how(tell('mode', { id }))).toBe('manual, asks');
  });
});

describe('model and effort', () => {
  const how = async (id: string): Promise<string> => (await until(id, (c) => !!c.note)).note;
  it.each([[{}, 'none none'], [{ model: 'sonnet', effort: 'high' }, 'sonnet high'], [{ model: '--dangerously-skip-permissions', effort: 'x y' }, 'none none']])('%j starts it with %s', async (o, is) => expect(await how(tell('how', o))).toBe(is));
  it('change while the session runs; going back to your usual one starts it anew, once idle', async () => {
    const id = tell('hi', { model: 'opus' }); await until(id, (c) => !c.busy); expect(await setMode(id, 'ask', { model: 'haiku', effort: 'low' })).toBeNull(); expect(chatOf(id).mine).toBe(true); expect(await how(tell('how', { id }))).toBe('haiku low');
    await setMode(id, 'ask', {}); expect(chatOf(id).mine).toBe(false); expect(await how(tell('how', { id }))).toBe('none none');
  });
});

describe('pictures', () => {
  const png = { type: 'image/png', data: 'iVBORw0KGgo=' };
  it('go with a message, or alone', async () => { const id = tell('', { pictures: [png] }), note = (await until(id, (c) => !!c.note)).note; expect(note).toBe('1 picture, no text'); });
  it.each([[[{ ...png, type: 'image/svg+xml' }]], [[{ ...png, data: '../x' }]], [[{ ...png, data: '' }]], [Array(5).fill(png)], ['x'], [[null]]])('not %j', (l) => { expect(picturesOf(l)).toBeNull(); expect(say({ folder, text: 'hi', pictures: l }, { claude }).hint).toMatch(/picture/); });
  it('are kept for a week as files only Doppelgeist names', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pictures-')); try {
      writeFileSync(join(dir, 'mine.png'), ''); const a = savePictures([png], { dir }).files[0]; expect(readFileSync(a).toString('base64')).toBe(png.data); savePictures([png], { dir, now: Date.now() + 8 * 864e5 }); expect(existsSync(a)).toBe(false); expect(readdirSync(dir)).toHaveLength(2); expect(existsSync(join(dir, 'mine.png'))).toBe(true); expect(savePictures([], { dir }).hint).toBeTruthy();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

describe('what you are asked', () => {
  it('shows all of a change, and characters that hide something', () => { expect(askOf('1', 'Edit', { file_path: 'a.ts', old_string: 'x', new_string: 'y' })).toMatchObject({ title: 'Change a.ts?', detail: 'Replace:\nx\n\nWith:\ny' }); expect(askOf('1', 'Bash', { command: 'ls \u202e# hi' }).detail).toBe('ls \\u202e# hi'); });
  it('says when it is too long to show', () => expect(askOf('1', 'Write', { file_path: 'a', content: 'x'.repeat(20005) }).detail).toMatch(/5 more characters are not shown/));
});

it('finds the newest Claude Code of the editors', () => {
  const home = mkdtempSync(join(tmpdir(), 'claude-')); try {
    for (const v of ['2.1.99', '2.1.100']) { const d = join(home, '.vscode', 'extensions', `anthropic.claude-code-${v}-win32-x64`, 'resources', 'native-binary'); mkdirSync(d, { recursive: true }); writeFileSync(join(d, 'claude.exe'), ''); }
    expect(findClaude({ home, platform: 'win32' })).toContain('2.1.100'); expect(findClaude({ home, platform: 'linux' })).toBeNull();
  } finally { rmSync(home, { recursive: true, force: true }); }
});
