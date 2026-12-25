import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, parse, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
// @ts-expect-error plain JS module
import { chatOf, leave, stop } from '../dev/chat.mjs';
// @ts-expect-error plain JS module
import { chooser, firstOf, fits, pickFolder, placesFor, startFirst } from '../dev/first.mjs';
// @ts-expect-error plain JS module
import { ghostsApi } from '../dev/ghosts.mjs';
// @ts-expect-error plain JS module
import { countWork, earnWisdom, readHunt, saveGame } from '../dev/hunt.mjs';
import { HOMES, rebuilt } from '../src/ghosts/hunt/village';

const claude = [process.execPath, resolve('test/fake-claude.mjs')]; let home = '', root = '', o: Record<string, unknown> = {}; const ids: string[] = [];
type P = { what: string; name: string; since?: number };
beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'first-')); root = join(home, 'my-app'); mkdirSync(root); o = { home: join(home, '.claude'), user: home, root, isAlive: () => false }; });
afterEach(async () => { for (const id of ids.splice(0)) { stop(id); for (let i = 0; i < 100 && chatOf(id).busy; i++) await new Promise((r) => setTimeout(r, 25)); await leave(id); } rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
const quiet = (name: string, days: number): void => {
  const at = new Date(Date.now() - days * 864e5), d = join(home, '.claude', 'projects', name), f = join(d, 'aaaaaaaa-1.jsonl'); mkdirSync(d, { recursive: true }); mkdirSync(join(home, name), { recursive: true });
  writeFileSync(f, `${JSON.stringify({ type: 'user', timestamp: at.toISOString(), cwd: join(home, name), message: { content: 'Add a cart' } })}\n${JSON.stringify({ type: 'last-prompt', lastPrompt: 'Add a cart' })}\n`); utimesSync(f, at, at);
};
const names = (): string[] => placesFor(o).map((p: P) => `${p.what} ${p.name}`);

describe('where a first session can start', () => {
  it('is one project, not the disk or the home folder', () => { expect(fits(root, home)).toBe(true); for (const f of ['', home, parse(home).root, join(home, 'none')]) expect(fits(f, home)).toBe(false); });
  it('is the open folder, after a project that has gone quiet, and each only once', () => { expect(names()).toEqual(['here my-app']); quiet('shop', 20); quiet('old', 40); expect(names()).toEqual(['last shop', 'here my-app']); quiet('my-app', 10); expect(names()).toEqual(['last my-app']); quiet('later', 200); expect(names()).toEqual(['last my-app']); });
  it('is nothing when only the home folder is open', () => { expect(firstOf({ ...o, root: home, claude })).toEqual({ claude: true, places: [] }); expect(firstOf({ ...o, claude: [null] }).claude).toBe(false); });
  it('never tells the page a path', () => { expect(JSON.stringify(firstOf({ ...o, claude }))).not.toContain(home.slice(-8)); });
});

describe('choosing a folder', () => {
  it('takes one project, and says why not', async () => {
    expect(await pickFolder({ user: home, run: async () => '' })).toEqual({ none: true }); expect((await pickFolder({ user: home, run: async () => home })).hint).toMatch(/one project/); expect((await pickFolder({ user: home, run: async () => { throw new Error('x'); } })).hint).toMatch(/did not open/);
    mkdirSync(join(home, 'site')); expect(await pickFolder({ user: home, run: async () => `${join(home, 'site')}\r\n` })).toEqual({ name: 'site' }); expect(names()).toEqual(['picked site', 'here my-app']);
  });
  it('opens one window at a time', async () => { let shut = (_: string): void => {}; const a = pickFolder({ user: home, run: () => new Promise((r) => { shut = r; }) }); expect((await pickFolder({ user: home })).hint).toMatch(/open already/); shut(''); await a; });
  it.each(['win32', 'darwin', 'linux'])('has a window on %s', (p) => { const [exe, args] = chooser(p); expect(exe).toBeTruthy(); expect(args.length).toBeGreaterThan(1); });
});

describe('the first session', () => {
  it('starts with the message, in a place the server knows', () => { const r = startFirst({ what: 'here', text: 'hi' }, { ...o, claude }); ids.push(r.id); expect(r).toMatchObject({ key: expect.stringContaining('my-app') }); expect(chatOf(r.id).mine).toBe(true); });
  it('does not start without one, or anywhere else', () => { expect(startFirst({ what: 'here', text: ' ' }, { ...o, claude }).hint).toMatch(/message/); for (const what of ['/etc', root, undefined]) expect(startFirst({ what, text: 'hi' }, { ...o, claude }).hint).toMatch(/gone/); });
  it('is asked for over the page’s address, and only from the page itself', async () => {
    const ask = async (url: string, body?: object, headers = {}): Promise<[number, Record<string, unknown>]> => { let out: [number, Record<string, unknown>] = [0, {}]; await ghostsApi({ url: `/api/ghosts/${url}`, method: body ? 'POST' : 'GET', headers: { host: '127.0.0.1:1', ...headers } }, { root, readBody: async () => JSON.stringify(body), send: (c: number, b: Record<string, unknown>) => { out = [c, b]; }, res: null, options: { ...o, claude, file: join(home, 'ghosts.json') } }); return out; };
    expect((await ask('first'))[1]).toMatchObject({ ok: true, claude: true, note: '' }); expect((await ask('first/start', { what: 'here', text: 'hi' }, { origin: 'http://elsewhere.example' }))[0]).toBe(403);
    const [, r] = await ask('first/start', { what: 'here', text: 'crash' }), id = String(r.id); ids.push(id); expect(r.ok).toBe(true); let note = ''; for (let i = 0; i < 200 && !note; i++) { note = String((await ask(`first?id=${id}`))[1].note); await new Promise((f) => setTimeout(f, 25)); } expect(note).toBe('Not logged in');
  });
});

describe('the village', () => {
  it('gets a house for each of the first three results that work', () => { expect([4, 5, 7, 12].map((n) => rebuilt(n, 4))).toEqual([0, 1, 3, HOMES.length]); });
  it('is counted by the server, also while no page shows the Hunt, and a saved game does not undo it', () => {
    const file = join(home, 'hunt.json'), tools: object[] = [], count = (): number => countWork({ tools, home: join(home, '.claude'), file }).worked; expect(count()).toBe(0);
    earnWisdom({ key: 'a', what: 'works', text: 'Cart', work: { id: '1', title: 'Cart' } }, { file }); earnWisdom({ key: 'a', what: 'fixed', text: 'Cart', work: { id: '2', title: 'Cart' } }, { file }); earnWisdom({ key: 'a', what: 'agree', text: 'x' }, { file }); expect(count()).toBe(2);
    expect(saveGame({ m: 1, village: { from: 0 } }, { file })).toBeNull(); expect(count()).toBe(2); expect(readHunt(file).game.village).toEqual({ from: 0 });
  });
});
