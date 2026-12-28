/** Running a session from the page: the server asks, the VS Code window that holds the session closes its tab. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error plain JavaScript without types
import { processOf, takeOver } from '../dev/takeover.mjs';

const { answer, closeTab, shows } = createRequire(import.meta.url)('../extension/takeover.js');
const ID = 'aaaaaaaa-1111', tab = (label: string, viewType = 'mainThreadWebview-claudeVSCodePanel') => ({ label, input: { viewType } });
type Tab = ReturnType<typeof tab>;
/** A window with these tabs; the command brings `front` forward. */
function editor(tabs: Tab[], front?: Tab) {
  const closed: string[] = [], ran: unknown[][] = [], groups = { all: [{ tabs }], activeTabGroup: { activeTab: tabs[0] }, close: async (t: Tab) => { closed.push(t.label); } };
  return { closed, ran, vscode: { window: { tabGroups: groups }, commands: { executeCommand: async (...a: unknown[]) => { ran.push(a); if (front) groups.activeTabGroup.activeTab = front; } } } };
}
const quick = { tries: 2, step: 1 };

describe('the title on a tab', () => {
  it.each([['Fix the fee', 'Fix the fee', true], ['Fix the fee  ', 'Fix the fee', true], ['A rather long session ti…', 'A rather long session title here', true], ['remote:Fix the fee', 'Fix the fee', true], ['Fix the', 'Fix the fee', false], ['…', 'anything', false], ['Other long session title…', 'A rather long session title here', false]])('%s for %s', (label, title, is) => expect(shows(label, title)).toBe(is));
});

describe('closing the tab', () => {
  it('shows the session by its id, then closes that tab', async () => {
    const mine = tab('Fix the fee'), e = editor([tab('a.ts', ''), tab('Other'), mine], mine);
    expect(await closeTab({ id: ID, titles: ['Fix the fee'] }, e.vscode, quick)).toBe('closed'); expect(e.closed).toEqual(['Fix the fee']); expect(e.ran).toEqual([['claude-vscode.editor.open', ID]]);
  });
  it('closes nothing and opens nothing without a tab of that name, and nothing else when another tab comes forward', async () => {
    const none = editor([tab('Other'), tab('Fix the fee', 'mainThreadWebview-markdown')]); expect(await closeTab({ id: ID, titles: ['Fix the fee'] }, none.vscode, quick)).toMatch(/no tab/); expect(none.ran).toEqual([]);
    const other = tab('Other'), e = editor([other, tab('Fix the fee')], other); expect(await closeTab({ id: ID, titles: ['Fix the fee'] }, e.vscode, quick)).toMatch(/did not come/); expect([...none.closed, ...e.closed]).toEqual([]);
  });
});

describe('the whole way', () => {
  let dir = '';
  beforeEach(() => { dir = join(mkdtempSync(join(tmpdir(), 'takeover-')), 'close-tab'); });
  afterEach(() => rmSync(join(dir, '..'), { recursive: true, force: true }));
  const tools = [{ sessions: [{ id: ID, title: 'Fix the fee' }] }], one = (status = 'idle', app = 'claude-vscode') => () => [{ id: ID, pid: 100, status, app }];
  const ask = (o: object = {}): Promise<string | null> => takeOver(ID, { tools, dir, names: join(dir, 'none.json'), look: async () => ({ parent: 42, name: 'claude.exe' }), running: one(), isAlive: () => true, kill: () => {}, wait: 2000, step: 10, ...o });
  /** The extension of the window with this process id, looking at the folder. */
  function window(pid: number, tabs: Tab[], front?: Tab) {
    const e = editor(tabs, front), seen = new Set<string>(), t = setInterval(() => { if (existsSync(dir)) for (const f of readdirSync(dir)) void answer(f, { vscode: e.vscode, say: () => {}, dir, pid, seen, timing: quick }); }, 5);
    return { ...e, stop: () => clearInterval(t) };
  }

  it('ends the session in the window that holds it, and leaves nothing behind', async () => {
    const mine = tab('Fix the fee'), w = window(42, [mine], mine), not = window(7, [tab('Fix the fee')]);
    expect(await ask({ isAlive: () => w.closed.length === 0 })).toBeNull(); w.stop(); not.stop(); expect([w.closed, not.closed]).toEqual([['Fix the fee'], []]); expect(readdirSync(dir)).toEqual([]);
  });
  it('says why when the window cannot close it, when it goes on running, and when nobody answers', async () => {
    const mine = tab('Fix the fee'), x = window(42, [mine], mine); expect(await ask({ wait: 300 })).toMatch(/still running/); x.stop();
    expect(await ask({ wait: 50 })).toMatch(/did not answer/); expect(readdirSync(dir)).toEqual([]);
  });
  it('stops the process of a session that has no tab, as in the side bar', async () => {
    const w = window(42, [tab('Other')]), killed: number[] = [];
    expect(await ask({ kill: (pid: number) => killed.push(pid), isAlive: () => !killed.length })).toBeNull(); expect(killed).toEqual([100]); expect(w.closed).toEqual([]); w.stop();
  });
  it('stops nothing that is not Claude, has begun to work again, or cannot be stopped', async () => {
    const w = window(42, [tab('Other')]), killed: number[] = [], kill = (pid: number) => killed.push(pid);
    expect(await ask({ kill, look: async () => ({ parent: 42, name: 'rust-analyzer.exe' }) })).toMatch(/no tab/);
    let looks = 0; expect(await ask({ kill, running: () => one(looks++ ? 'busy' : 'idle')() })).toMatch(/working again/); expect(killed).toEqual([]);
    expect(await ask({ step: 500 })).toMatch(/no tab/); w.stop();
  });
  it('asks nothing of VS Code for a session that works, waits, runs elsewhere or is already closed', async () => {
    expect(await ask({ running: one('busy') })).toMatch(/still working/); expect(await ask({ running: one('waiting') })).toMatch(/waiting for your answer/); expect(await ask({ running: one('idle', 'cli') })).toMatch(/outside VS Code/);
    expect(await ask({ running: () => [] })).toBeNull(); expect(await ask({ running: one('idle', 'sdk-cli') })).toBeNull(); expect(await ask({ tools: [] })).toMatch(/gone/); expect(await ask({ look: async () => ({ parent: 0, name: '' }) })).toMatch(/could not be found/); expect(existsSync(dir)).toBe(false);
  });
  it('finds the process that started another, and its name', async () => { expect(await processOf(process.pid)).toEqual({ parent: process.ppid, name: expect.stringMatching(/^node/i) }); expect((await processOf(-1)).parent).toBe(0); }, 20000);
});
