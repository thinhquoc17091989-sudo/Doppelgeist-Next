import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error plain JavaScript without types
import { addProject, changeGhost, ghosts, ghostsApi, retire } from '../dev/ghosts.mjs';
// @ts-expect-error plain JavaScript without types
import { countWork, forging, LED, PRICES, readHunt, saveGame, worthOf } from '../dev/hunt.mjs';
import { forgeCost, SLOTS } from '../src/ghosts/hunt/rules';

type T = { key: string; name: string; look: string; hidden: boolean; folder: string; state: string; sessions: { id: string }[] };
let home = '', file = '', hunt = '';
const T0 = Date.now() - 60_000, isAlive = (): boolean => true, all = (o = {}): T[] => ghosts({ home, file, isAlive, ...o }), names = (): string[] => all().map((t) => t.name), of = (name: string): T => all({ every: true }).find((t) => t.name === name)!;
/** A session whose last message is from `at`. */
const session = (id: string, folder: string, at = T0, status = 'idle', pid = 1): void => {
  mkdirSync(join(home, 'sessions'), { recursive: true }); mkdirSync(join(home, 'projects', id), { recursive: true }); mkdirSync(folder, { recursive: true });
  writeFileSync(join(home, 'sessions', `${pid}.json`), JSON.stringify({ pid, sessionId: id, cwd: folder, status, statusUpdatedAt: at }));
  writeFileSync(join(home, 'projects', id, `${id}.jsonl`), `${JSON.stringify({ type: 'user', cwd: folder, timestamp: new Date(at).toISOString(), message: { content: 'Go on' } })}\n`);
};
const go = (name: string): string | null => retire(of(name).key, { file, tools: all(), hunt: { file: hunt } });
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'retire-')); file = join(home, 'mine', 'ghosts.json'); hunt = join(home, 'mine', 'hunt.json'); session('aaaaaaaa-1', join(home, 'bikes')); session('bbbbbbbb-2', join(home, 'alarm'), T0, 'idle', 2);
  const k = of('bikes').key; writeFileSync(hunt, JSON.stringify({ since: 1, xp: { [k]: 200 }, game: { money: 10, m: 4, hp: 7, gear: { [k]: { w: 1, h: 1, a: 0, f: 1, own: { w: 2, h: 1, a: 0 }, feats: ['power'], cls: 'ranger', charm: 'coin' } }, charms: { coin: 1 } } }));
});
afterEach(() => rmSync(home, { recursive: true, force: true }));

describe('adding a project', () => {
  it('gives a folder its ghost before it has a session, and keeps it', () => {
    const f = join(home, 'shop'); mkdirSync(f); expect(addProject(f, { file, tools: all() })).toMatchObject({ name: 'shop' }); expect(names()).toEqual(['alarm', 'bikes', 'shop']); expect(of('shop')).toMatchObject({ folder: f, state: 'rest', sessions: [], hidden: false });
    session('cccccccc-3', f, T0, 'idle', 3); expect(names()).toEqual(['alarm', 'bikes', 'shop']); expect(of('shop').sessions).toHaveLength(1);
    expect(changeGhost({ key: of('shop').key, name: 'Web shop' }, { file, tools: all() })).toBeNull(); expect(names()).toContain('Web shop');
  });
  it('says when it is there already, and brings back one that is hidden or retired', () => {
    const f = join(home, 'bikes'), look = of('bikes').look; expect(addProject(f, { file, tools: all() }).hint).toMatch(/there already/);
    changeGhost({ key: of('bikes').key, hidden: true }, { file, tools: all() }); expect(addProject(f, { file, tools: all() }).hint).toBeUndefined(); expect(of('bikes').hidden).toBe(false);
    expect(go('bikes')).toBeNull(); expect(names()).toEqual(['alarm']); addProject(f, { file, tools: all() }); expect(names()).toEqual(['alarm', 'bikes']); expect(of('bikes').look).toBe(look);
  });
  it('makes a folder for a new one beside the others, and never over one that is there', async () => {
    const ask = async (path: string, body: object, first = {}): Promise<Record<string, string>> => { let out = {}; await ghostsApi({ url: `/api/ghosts/${path}`, method: 'POST', headers: { host: '127.0.0.1:5173' } }, { root: '', readBody: async () => JSON.stringify(body), send: (_: number, b: object) => { out = b; }, options: { home, file, isAlive, first: { user: home, ...first } } }); return out; };
    expect((await ask('add/where', {})).where).toBe(home); expect(await ask('add', { name: ' Web shop ' })).toMatchObject({ ok: true, name: 'Web shop' }); expect(existsSync(join(home, 'Web shop'))).toBe(true); expect(names()).toContain('Web shop');
    expect((await ask('add', { name: 'Web shop' })).hint).toMatch(/there already/); for (const name of ['', '..', '../x', 'a/b', 'a\\b', 'C:', 'nul', 'end.']) expect((await ask('add', { name })).ok).toBe(false); expect(names()).toHaveLength(3);
    const other = join(home, 'other'); mkdirSync(other); let from = ''; expect((await ask('add/where', { change: true }, { run: async (_: string, __: string[], env: Record<string, string>) => { from = env.DOPPEL_START!; return other; } })).where).toBe(other); expect(from).toBe(home); await ask('add', { name: 'app' }); expect(existsSync(join(other, 'app'))).toBe(true);
  });
  it('lets the person choose the folder, over the page’s own address only', async () => {
    const f = join(home, 'shop'); mkdirSync(f); const ask = async (picks: string, headers = {}): Promise<Record<string, unknown>> => { let body = {}; await ghostsApi({ url: '/api/ghosts/add', method: 'POST', headers: { host: '127.0.0.1:5173', ...headers } }, { root: '', readBody: async () => '{}', send: (_: number, b: object) => { body = b; }, options: { home, file, isAlive, first: { user: home, run: async () => picks } } }); return body; };
    expect(await ask('')).toEqual({ ok: true, none: true }); expect(await ask(home)).toMatchObject({ ok: false }); expect(await ask(f, { origin: 'https://evil.example' })).toMatchObject({ ok: false }); expect(names()).toHaveLength(2);
    expect(await ask(f)).toMatchObject({ ok: true, name: 'shop' }); expect(names()).toContain('shop');
  });
});

describe('retiring a ghost', () => {
  it('asks the prices of the shop', () => { for (const [slot, , , cost] of SLOTS) expect(PRICES[slot]).toEqual(cost); expect([0, 3, 9].map(forging)).toEqual([0, 3, 9].map(forgeCost)); });
  it('takes it off, sells its gear for half, and keeps what it learned and a copy of the game', () => {
    const k = of('bikes').key, before = readFileSync(hunt, 'utf8'), gold = (20 + 120 + 30 + 500) / 2; expect(worthOf(k, { file: hunt })).toEqual({ xp: 200, gold }); expect(go('bikes')).toBeNull(); expect(names()).toEqual(['alarm']);
    const { game, xp } = readHunt(hunt); expect(game).toMatchObject({ money: 10 + gold, m: 4, hp: 7, sales: 1, charms: { coin: 1 }, retired: { [k]: { name: 'bikes', xp: 200, gear: { w: 1, f: 1 } } } }); expect(game.gear[k]).toEqual({ w: 0, h: 0, a: 0, own: { w: 0, h: 0, a: 0 }, feats: ['power'], cls: 'ranger' }); expect(xp[k]).toBe(200);
    expect(readFileSync(`${hunt}.before-retire`, 'utf8')).toBe(before); expect(existsSync(join(home, 'bikes'))).toBe(true);
  });
  it('comes back with new work, and not because a chat was closed', () => {
    go('bikes'); session('aaaaaaaa-1', join(home, 'bikes'), T0, 'idle'); rmSync(join(home, 'sessions', '1.json')); expect(names()).toEqual(['alarm']); // The file is new, its last message is not
    session('aaaaaaaa-1', join(home, 'bikes'), Date.now() + 1000); expect(names()).toEqual(['alarm', 'bikes']); session('aaaaaaaa-1', join(home, 'bikes'), T0); expect(names()).toEqual(['alarm', 'bikes']);
  });
  it('does not take one that works, or that nobody knows', () => {
    session('aaaaaaaa-1', join(home, 'bikes'), T0, 'busy'); expect(go('bikes')).toMatch(/still working/); expect(retire('nobody', { file, tools: all() })).toMatch(/gone/); expect(readHunt(hunt).game.sales).toBeUndefined(); expect(names()).toHaveLength(2);
  });
  it('stays when its gear could not be sold', () => { writeFileSync(`${hunt}.lock`, ''); expect(go('bikes')).toMatch(/Try again/); expect(names()).toEqual(['alarm', 'bikes']); });
  it('does not let a page that still has the gear save over the sale', () => {
    const old = readHunt(hunt).game; go('bikes'); expect(saveGame(old, { file: hunt, me: 'a', force: true })).toBe(LED); expect(saveGame({ ...readHunt(hunt).game, money: 1 }, { file: hunt, me: 'a' })).toBeNull();
  });
  it('keeps count of its sessions, so old work is not paid twice', () => {
    const count = (): number => countWork({ tools: all({ every: true }), home, file: hunt }).xp[of('bikes').key]; count(); const marks = Object.keys(readHunt(hunt).marks); go('bikes'); count(); expect(Object.keys(readHunt(hunt).marks)).toEqual(marks); expect(count()).toBe(200);
  });
});
