/** The same rules, hooks, tools and requests for Claude Code as for Kiro, beside Kiro's and without touching them. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
// @ts-expect-error plain JavaScript without types
import { claudeOutdated, fullRules, initClaude, mergeSettings } from '../bin/init-claude.mjs';
// @ts-expect-error plain JavaScript without types
import { runInit } from '../bin/init.mjs';
// @ts-expect-error plain JavaScript without types
import { aiOf, chooseAi } from '../bin/which-ai.mjs';
// @ts-expect-error plain JavaScript without types
import { changedApproved } from '../bin/cli-hook.mjs';
// @ts-expect-error plain JavaScript without types
import { recordVersions, noteWhy } from '../dev/history.mjs';
// @ts-expect-error plain JavaScript without types
import { startDoppel } from '../bin/serve.mjs';
// @ts-expect-error plain JavaScript without types
import { endChats } from '../dev/chat.mjs';
// @ts-expect-error plain JavaScript without types
import { isSetUp, refreshPaths } from '../extension/setup.js';
import { kt, setAi } from '../src/ui/ai-name.ts';

const PKG = process.cwd(), RULES = '.claude/doppel/architecture.md', KIRO = '.kiro/steering/architecture.md';
let root: string;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'dg-claude-')); process.env.DOPPELGEIST_DESIGN = join(root, 'design.json'); });
afterEach(() => { delete process.env.DOPPELGEIST_DESIGN; rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
const put = (rel: string, text: string): void => { mkdirSync(dirname(join(root, rel)), { recursive: true }); writeFileSync(join(root, rel), text); };
const get = (rel: string): string => readFileSync(join(root, rel), 'utf8'), json = (rel: string) => JSON.parse(get(rel));
type Hook = { command: string; args: string[] };
/** Runs a hook the way Claude Code does: the program itself, with the project's folder filled in. */
const run = (event: string, input: object = {}) => {
  const h: Hook = json('.claude/settings.json').hooks[event].at(-1).hooks[0];
  return spawnSync(h.command === 'node' ? process.execPath : h.command, h.args.map((a) => a.replace('${CLAUDE_PROJECT_DIR}', root)), { cwd: root, encoding: 'utf8', input: JSON.stringify({ cwd: root, ...input }) });
};
const DIAGRAM = '# shop\n\n```mermaid\nflowchart TD\n  Api[API]\n```\n\n| Element | Responsibility | Requirements | Status |\n|---|---|---|---|\n| Api | Answers | R1 | approved |\n';

describe('setting a project up for Claude', () => {
  it('writes its rules, hooks and tools, nothing of Kiro’s, and the second time nothing at all', () => {
    const r = initClaude(root, PKG); expect(r.failed).toEqual([]); for (const f of [RULES, '.claude/rules/doppel.md', '.claude/settings.json', '.mcp.json', '.claude/doppel/run.mjs', 'proposals.md', 'architecture']) expect(existsSync(join(root, f)), f).toBe(true);
    expect(existsSync(join(root, '.kiro'))).toBe(false); expect(initClaude(root, PKG)).toMatchObject({ created: [], merged: [], updated: [], failed: [] }); expect(isSetUp(root)).toMatchObject({ ready: true, kiro: false, claude: true });
  });
  it('gives Claude the same rules, without what only Kiro understands', () => {
    const t = fullRules('x.mjs'); expect(t).not.toMatch(/kiro|#\[\[|inclusion:|spec design/i); expect(t).toMatch(/publish_proposal/); expect(t).toMatch(/@doppel:begin/); expect(t).toMatch(/node x\.mjs <element-id>/);
    initClaude(root, PKG); expect(get('.claude/rules/doppel.md').split('\n').length).toBeLessThan(40);
  });
  it('leaves a project’s Kiro setup as it was, and the other way round', () => {
    runInit(root, PKG); const files = [KIRO, '.kiro/settings/mcp.json', '.kiro/agents/doppel.json', '.kiro/doppel/run.mjs', '.kiro/hooks/drift-on-prompt.json'], was = files.map(get); initClaude(root, PKG); expect(files.map(get)).toEqual(was); const mine = get('.claude/settings.json'); runInit(root, PKG); expect(get('.claude/settings.json')).toBe(mine);
  });
  it('adds to settings and servers that are there, and loses none of them', () => {
    const other = { hooks: [{ type: 'command', command: 'echo hi' }] }; put('.claude/settings.json', JSON.stringify({ model: 'opus', permissions: { allow: ['Bash(ls)'], deny: ['Read(.env)'] }, hooks: { Stop: [other], PreToolUse: [other] } })); put('.mcp.json', JSON.stringify({ mcpServers: { mine: { command: 'x' } } }));
    expect(initClaude(root, PKG).merged).toEqual(expect.arrayContaining(['.claude/settings.json', '.mcp.json'])); const s = json('.claude/settings.json');
    expect(s).toMatchObject({ model: 'opus', permissions: { deny: ['Read(.env)'] } }); expect(s.permissions.allow).toEqual(expect.arrayContaining(['Bash(ls)', 'mcp__doppel-drift'])); expect(s.hooks.Stop[0]).toEqual(other); expect(s.hooks.Stop).toHaveLength(2); expect(s.hooks.PreToolUse).toEqual([other]); expect(json('.mcp.json').mcpServers).toMatchObject({ mine: { command: 'x' }, 'doppel-drift': { command: 'node' } });
  });
  it('does not touch settings it cannot read, and says so', () => { put('.claude/settings.json', '{ "model": "opus", }'); const r = initClaude(root, PKG); expect(r.failed.join()).toMatch(/not valid JSON/); expect(get('.claude/settings.json')).toBe('{ "model": "opus", }'); });
  it('replaces an older hook of its own instead of adding a second one, and keeps the server off for who switched it off', () => {
    const script = (rel: string) => ['.claude/doppel/run.mjs', rel], old = { hooks: [{ type: 'command', command: 'node old/bin/cli-hook.mjs stop' }, { type: 'command', command: 'mine' }] };
    const s = mergeSettings({ hooks: { Stop: [old] }, disabledMcpjsonServers: ['doppel-drift'] }, script); expect(s.hooks.Stop).toHaveLength(2); expect(s.hooks.Stop[0].hooks).toEqual([{ type: 'command', command: 'mine' }]); expect(s.enabledMcpjsonServers).toBeUndefined(); expect(mergeSettings({ hooks: [] }, script)).toBeNull();
  });
  it('brings older rules up to date and keeps them beside, but never the person’s own', () => {
    initClaude(root, PKG); put(RULES, '<!-- doppel-rules: 1.1 -->\nold'); put('.claude/rules/doppel.md', 'mine'); expect(claudeOutdated(root)).toEqual(['Claude’s rules']);
    initClaude(root, PKG); expect(get('.claude/doppel/architecture.md.bak')).toMatch(/old/); expect(get('.claude/rules/doppel.md')).toBe('mine'); expect(claudeOutdated(root)).toEqual([]);
  });
  it('names no install folder, and an update moves the launcher to the new version', () => { initClaude(root, PKG); for (const f of ['.claude/settings.json', '.mcp.json', RULES]) expect(get(f)).not.toContain(PKG.split('\\').join('/')); put('.claude/doppel/where.json', '{"dir":"/old"}'); expect(refreshPaths(root, PKG)).toEqual(['.claude/doppel/where.json']); });
});

describe('what the hooks do', () => {
  it('note a message and the end of a turn, and say only what differs', () => {
    initClaude(root, PKG); const quiet = run('UserPromptSubmit', { prompt: 'hello' }); expect(quiet.status).toBe(0); expect(quiet.stdout).toBe(''); expect(json('.doppel/cli-ack.json').prompt).toBe('hello'); expect(json('.doppel/last-request.json').by).toBe('Claude');
    put('architecture/shop.md', DIAGRAM); expect(run('UserPromptSubmit', { prompt: 'hello' }).stdout).toMatch(/^drift: 1 with no code/); expect(run('Stop', { last_assistant_message: 'Done.' }).status).toBe(0); expect(json('.doppel/cli-stopped.json').reply).toBe('Done.');
  });
  it('tell Claude what follows when it changed an approved diagram, and not for another file', () => {
    initClaude(root, PKG); put('architecture/shop.md', DIAGRAM); const out = run('PostToolUse', { tool_input: { file_path: join(root, 'architecture', 'shop.md') } }), note = JSON.parse(out.stdout).hookSpecificOutput;
    expect(note.hookEventName).toBe('PostToolUse'); expect(note.additionalContext).toContain(RULES); expect(note.additionalContext).toContain('node .claude/doppel/run.mjs mcp/update-trace.mjs'); expect(run('PostToolUse', { tool_input: { file_path: join(root, 'src', 'a.ts') } }).stdout).toBe('');
    const at = (p: string): boolean => changedApproved({ cwd: root, tool_input: { file_path: p } }); expect(at('architecture/shop/pay.state.md')).toBe(false); expect(at('architecture/shop/pay.md')).toBe(true); expect(at('proposals.md')).toBe(false);
  });
  it('never stop a message on a computer without Doppelgeist', () => {
    initClaude(root, PKG); put('.claude/doppel/where.json', '{"dir":"/gone"}'); const h: Hook = json('.claude/settings.json').hooks.UserPromptSubmit[0].hooks[0], env = { ...process.env, HOME: root, USERPROFILE: root };
    const go = (args: string[]) => spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', input: '{}', env }).status; expect(go(h.args.map((a) => a.replace('${CLAUDE_PROJECT_DIR}', root)))).toBe(0); expect(go([join(root, '.claude/doppel/run.mjs'), 'mcp/update-trace.mjs', 'x'])).toBe(1);
  });
});

describe('who gets a request', () => {
  it('is Kiro, unless the project is set up for Claude alone or the person chose', () => { expect(aiOf(root)).toBe('kiro'); put(RULES, 'x'); expect(aiOf(root)).toBe('claude'); put(KIRO, 'x'); expect(aiOf(root)).toBe('kiro'); chooseAi(root, 'claude'); expect(aiOf(root)).toBe('claude'); chooseAi(root, 'kiro'); expect(aiOf(root)).toBe('kiro'); });
  it('is named on the page, but what people wrote is left alone', () => {
    expect(kt`Ask Kiro about ${'Kiro'}`).toBe('Ask Kiro about Kiro'); setAi('claude'); try { expect(kt`Ask Kiro about ${'Kiro'}`).toBe('Ask Claude about Kiro'); expect(kt('Kiro’s Kiro CLI, Kiroween')).toBe('Claude’s Claude session, Kiroween'); } finally { setAi('kiro'); }
  });
  it('is kept with the version it led to', () => { noteWhy(root, 'Split it', 'Claude'); recordVersions(root, DIAGRAM); const l = spawnSync(process.execPath, ['-e', `import('./dev/history.mjs').then((m) => console.log(JSON.stringify(m.readHistory(process.argv[1]))))`, root], { encoding: 'utf8' }).stdout; expect(l).toContain('"by":"Claude"'); });
});

describe('the review page and Claude', () => {
  let server: { url: string; close: () => Promise<void> } | null = null; const typed: string[] = [], claude = [process.execPath, resolve('test/fake-claude.mjs')];
  const start = async (port: number): Promise<void> => { server = await startDoppel({ root, packageDir: PKG, port, autoOpen: false, claude, toRunningCli: () => null, onGenerate: async (p: { request: string }) => { typed.push(p.request); return 'Kiro'; } }); };
  afterEach(async () => { endChats(); await server?.close(); server = null; typed.length = 0; await new Promise((r) => setTimeout(r, 150)); });
  const ask = async (path: string, body?: object, headers = {}) => (await fetch(`${server!.url}api/${path}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) } : {})).json() as Promise<Record<string, any>>;
  it('sends to Kiro as before until Claude is chosen, sets the project up when asked, and then runs a session', async () => {
    await start(5490); expect(await ask('ask-kiro', { request: 'use Postgres' })).toMatchObject({ ok: true, where: 'Kiro' }); expect(typed[0]).toContain(KIRO); expect(await ask('ai')).toMatchObject({ use: 'kiro', found: true, setUp: { claude: false }, session: null });
    expect(await ask('ai', { use: 'claude' })).toMatchObject({ use: 'claude' }); expect(existsSync(join(root, '.claude'))).toBe(false); expect(await ask('map-project', {})).toMatchObject({ ok: false, hint: expect.stringMatching(/not set up for Claude/) });
    expect(await ask('ai', { setUp: true })).toMatchObject({ ok: true, setUp: { claude: true } }); const r = await ask('map-project', {}); expect(r).toMatchObject({ ok: true, where: 'Claude' }); expect(typed).toHaveLength(1);
    for (let i = 0; i < 80 && !existsSync(join(root, '.doppel', 'cli-stopped.json')); i++) await new Promise((x) => setTimeout(x, 50)); expect(existsSync(join(root, '.doppel', 'cli-stopped.json'))).toBe(true); expect(await ask('ai')).toMatchObject({ session: { id: r.session, state: 'done' } });
    expect((await ask('ask-kiro', { request: 'and Redis' })).session).toBe(r.session); // The same conversation goes on
  });
  it('shows the request with Claude’s rules in it, and lets no other page choose', async () => {
    initClaude(root, PKG); await start(5491); const p = await ask('generate', { ids: ['api'], send: false }); expect(p.request).toContain(RULES); expect(p.request).not.toContain('.kiro'); expect(p.command).toBe(`claude "${p.request}"`); expect(p.viaTerminal).toBe(true);
    expect(await ask('ai', { use: 'kiro' }, { Origin: 'http://evil.example' })).toMatchObject({ ok: false }); expect(aiOf(root)).toBe('claude');
  });
});
