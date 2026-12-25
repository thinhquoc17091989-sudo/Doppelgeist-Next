/**
 * Architecture is a choice for each project. This starts the real extension against a stand-in for
 * the editor: a project without architecture is asked nothing, in Kiro or in VS Code, and its
 * status bar item opens the ghosts page instead of asking to be set up.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import Module, { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const need = createRequire(import.meta.url), file = join(__dirname, '..', 'extension', 'extension.js');
const loader = Module as unknown as { _load: (id: string, ...rest: unknown[]) => unknown };
const load = loader._load;
let root: string, home: string;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'doppel-quiet-')); home = mkdtempSync(join(tmpdir(), 'doppel-quiet-home-')); vi.stubEnv('HOME', home); vi.stubEnv('USERPROFILE', home); });
afterEach(() => { loader._load = load; delete need.cache[file]; vi.unstubAllEnvs(); for (const d of [root, home]) rmSync(d, { recursive: true, force: true }); });

/** A stand-in for any part of the editor's API: callable, and every property is another one. */
const any = (own: Record<string, unknown> = {}): never => new Proxy(function () { /* nothing */ }, {
  get: (_t, k) => (k in own ? own[k as string] : k === 'then' || typeof k === 'symbol' ? undefined : any()), apply: () => any(), construct: () => any() as object,
}) as never;

async function start(appName: string, folder: string | null) {
  const asked: string[] = [], bars: Record<string, unknown>[] = [], lines: string[] = [];
  const ask = (t: string) => { asked.push(t); return Promise.resolve(undefined); };
  const bar = () => { const b: Record<string, unknown> = { shown: false, show() { b.shown = true; }, hide() { b.shown = false; }, dispose() { /* nothing */ } }; bars.push(b); return b; };
  const vscode = any({
    env: any({ appName }),
    workspace: any({ workspaceFolders: folder ? [{ uri: { fsPath: folder } }] : undefined }),
    window: any({ createStatusBarItem: bar, showInformationMessage: ask, showWarningMessage: ask, showErrorMessage: ask, showQuickPick: ask, showOpenDialog: ask, activeTextEditor: undefined, createOutputChannel: () => ({ appendLine: (l: string) => lines.push(l), dispose() { /* nothing */ } }) }),
  });
  loader._load = (id, ...rest) => (id === 'vscode' ? vscode : load(id, ...rest));
  const store = { get: () => undefined, update: () => Promise.resolve() };
  need(file).activate({ extensionPath: join(__dirname, '..', 'extension'), globalStorageUri: { fsPath: home }, extension: { packageJSON: { version: '0' } }, subscriptions: [], workspaceState: store, globalState: store });
  await new Promise((r) => setTimeout(r, 150));
  expect(lines.join('\n')).toContain('activated');
  return { asked, bar: bars[0]! };
}

describe('a project without architecture is left alone', () => {
  for (const app of ['Visual Studio Code', 'Kiro']) it(`asks nothing in ${app}, and the status bar opens the ghosts`, async () => {
    const { asked, bar } = await start(app, root);
    expect(asked).toEqual([]);
    expect(bar).toMatchObject({ shown: true, command: 'doppel.start', text: '$(circuit-board) Doppelgeist' });
    expect(String(bar.tooltip)).not.toMatch(/set ?up/i);
    expect(readdirSync(root)).toEqual([]);
  });

  it('opens the ghosts where there is a diagram too: architecture is a mode inside', async () => {
    mkdirSync(join(root, 'architecture')); writeFileSync(join(root, 'architecture', 'shop.md'), '# shop');
    const { asked, bar } = await start('Visual Studio Code', root);
    expect(asked).toEqual([]);
    expect(bar).toMatchObject({ shown: true, command: 'doppel.start' });
  });

  it('shows no item and asks nothing without a folder', async () => {
    const { asked, bar } = await start('Visual Studio Code', null);
    expect(asked).toEqual([]);
    expect(bar.shown).toBe(false);
  });
});
