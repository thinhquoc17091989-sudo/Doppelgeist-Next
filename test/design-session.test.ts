/** The one Claude conversation a project's requests go to (dev/ask-claude.mjs): the same again, also after a restart. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
// @ts-expect-error plain JavaScript without types
import { claudeFor, designIds, keepDesign } from '../dev/ask-claude.mjs';
// @ts-expect-error plain JavaScript without types
import { addItem, handOver } from '../dev/backlog.mjs';
// @ts-expect-error plain JavaScript without types
import { boardAct } from '../dev/board.mjs';
// @ts-expect-error plain JavaScript without types
import { ghostsApi } from '../dev/ghosts.mjs';
// @ts-expect-error plain JavaScript without types
import { chatOf, endChats, leave } from '../dev/chat.mjs';

const claude = [process.execPath, resolve('test/fake-claude.mjs')];
let at = '', root = '', home = '', file = '', backlog = '';
beforeEach(() => {
  at = mkdtempSync(join(tmpdir(), 'dg-design-')); root = join(at, 'Bike Share'); home = join(at, 'claude'); file = join(at, 'design.json'); backlog = join(at, 'backlog');
  mkdirSync(join(root, '.claude', 'doppel'), { recursive: true }); writeFileSync(join(root, '.claude', 'doppel', 'architecture.md'), 'x');
  mkdirSync(join(home, 'projects', 'bike'), { recursive: true }); mkdirSync(join(home, 'sessions'), { recursive: true });
});
afterEach(async () => { endChats(); await new Promise((r) => setTimeout(r, 200)); rmSync(at, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });

/** A server as it is after a start: it holds no conversation yet. */
const server = () => claudeFor(root, { claude, home, file, backlog });
const ask = async (s: ReturnType<typeof server>): Promise<string> => (await s.send('Draw inside Rides')).session;
/** What Claude Code keeps of a session once it has been written to. */
const transcript = (id: string): void => writeFileSync(join(home, 'projects', 'bike', `${id}.jsonl`), `${JSON.stringify({ type: 'user', cwd: root, timestamp: new Date().toISOString(), message: { content: [{ type: 'text', text: 'Draw inside Rides' }] } })}\n`);
/** The turn is over: only then can a session be let go, and a slow machine takes its time. */
const answered = async (id: string): Promise<void> => { while (chatOf(id).busy) await new Promise((r) => setTimeout(r, 50)); };
/** The server goes away, and with it what it ran. */
const restart = async (s: ReturnType<typeof server>, id: string): Promise<void> => { s.close(); await answered(id); await leave(id); };

describe('the session the requests of a project go to', () => {
  it('is the same for the next request, after it was left, and after a restart', async () => {
    const first = server(), id = await ask(first); transcript(id);
    expect(await ask(first)).toBe(id);
    await restart(first, id);
    const second = server(); expect(await ask(second)).toBe(id); second.close();
    expect(Object.values(JSON.parse(readFileSync(file, 'utf8')))).toEqual([id]);
  });
  it('is a new one when the old one is gone', async () => {
    const first = server(), id = await ask(first); await restart(first, id); // No transcript was kept
    const second = server(); expect(await ask(second)).not.toBe(id); second.close();
  });
  it('is a new one while the old one is open somewhere else: only one place can write to it', async () => {
    const first = server(), id = await ask(first); transcript(id); await restart(first, id);
    writeFileSync(join(home, 'sessions', '1.json'), JSON.stringify({ pid: process.pid, sessionId: id, cwd: root }));
    const second = server(); expect(await ask(second)).not.toBe(id); second.close();
  });
});

describe('the session that drew the map', () => {
  const drew = (id: string): void => { transcript(id); handOver(addItem({ kind: 'task', title: 'Draw the architecture' }, { folder: root, arch: true, dir: backlog }).id, id, { dir: backlog }); };

  it('takes the requests of the page, also when none was kept for the project yet', async () => {
    const id = '11111111-2222-3333-4444-555555555555'; drew(id);
    const s = server(); expect(await ask(s)).toBe(id); s.close();
  });
  it('takes them from then on when it was drawn after the last request', async () => {
    const s = server(), first = await ask(s); transcript(first); await answered(first); await leave(first);
    const id = '22222222-2222-3333-4444-555555555555'; transcript(id); keepDesign(root, id, file);
    expect(await ask(s)).toBe(id); s.close();
  });
  it('is kept by “Draw the architecture” on the board', async () => {
    const was = process.env.DOPPELGEIST_DESIGN, empty = join(at, 'Lock Firmware'); process.env.DOPPELGEIST_DESIGN = file; mkdirSync(empty);
    try {
      const r = await boardAct('map', { key: 'k', how: 'code' }, { tools: [{ key: 'k', folder: empty, sessions: [] }], dir: backlog, home, claude });
      expect(r.id).toBeTruthy(); expect(designIds(empty, { file, backlog })).toEqual([r.id, r.id]);
    } finally { process.env.DOPPELGEIST_DESIGN = was; }
  });
  it('is the one the chat beside the map talks to; a project without any starts one with the first message', async () => {
    const call = async (url: string, body?: object): Promise<Record<string, unknown>> => {
      let got: Record<string, unknown> = {};
      await ghostsApi({ url, method: body ? 'POST' : 'GET', headers: { host: '127.0.0.1:1' } }, { root, readBody: async () => JSON.stringify(body), send: (_: number, b: Record<string, unknown>) => { got = b; }, options: { home, claude, design: file, file: join(at, 'ghosts.json'), backlog: { dir: backlog } } });
      return got;
    };
    const before = await call('/api/ghosts/design'); expect(before).toMatchObject({ ok: true, id: '', claude: true });
    const r = await call('/api/ghosts/say', { key: before.key as string, text: 'What does Rides depend on?', design: true }); expect(r.ok).toBe(true); transcript(r.id as string);
    expect(await call('/api/ghosts/design')).toMatchObject({ id: r.id });
    const s = server(); expect(await ask(s)).toBe(r.id); s.close();
  });
});
