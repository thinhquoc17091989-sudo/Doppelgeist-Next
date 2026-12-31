/** The setup for GitHub Copilot (bin/init-copilot.mjs): its own files, one entry in .mcp.json, and nothing else touched. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
// @ts-expect-error plain JavaScript without types
import { initClaude } from '../bin/init-claude.mjs';
// @ts-expect-error plain JavaScript without types
import { initCopilot } from '../bin/init-copilot.mjs';
// @ts-expect-error plain JavaScript without types
import { isSetUp } from '../extension/setup.js';
// @ts-expect-error plain JavaScript without types
import { prepare } from '../dev/projects.mjs';

const PKG = resolve('.'), SHORT = '.github/instructions/doppel.instructions.md', RULES = '.github/doppel/architecture.md';
let root = '';
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'dg-copilot-')); });
afterEach(() => { rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
const put = (rel: string, text: string): void => { mkdirSync(dirname(join(root, rel)), { recursive: true }); writeFileSync(join(root, rel), text); };
const get = (rel: string): string => readFileSync(join(root, rel), 'utf8'), server = () => JSON.parse(get('.mcp.json')).mcpServers['doppel-drift'];

describe('setting a project up for Copilot', () => {
  it('writes its own files, keeps the person’s, and does nothing the second time', () => {
    put('.github/copilot-instructions.md', 'Our own words.'); put('AGENTS.md', 'Ours too.');
    put('.mcp.json', JSON.stringify({ mcpServers: { other: { command: 'x' } } }));
    expect(initCopilot(root, PKG)).toMatchObject({ failed: [] });
    expect(get(SHORT)).toMatch(/^---\napplyTo: '\*\*'\n/); expect(get(SHORT)).toContain(RULES); expect(get(SHORT)).not.toContain('.claude'); expect(get(RULES)).not.toContain('.kiro/hooks');
    expect(get('.github/copilot-instructions.md')).toBe('Our own words.'); expect(get('AGENTS.md')).toBe('Ours too.');
    expect(server()).toMatchObject({ type: 'stdio', tools: ['*'], command: 'node', env: { DOPPEL_AI: 'Copilot' } }); expect(JSON.parse(get('.mcp.json')).mcpServers.other).toEqual({ command: 'x' });
    expect(existsSync(join(root, '.claude'))).toBe(false); expect(existsSync(join(root, '.kiro'))).toBe(false);
    expect(initCopilot(root, PKG)).toMatchObject({ created: [], merged: [], updated: [], failed: [] });
    expect(isSetUp(root)).toMatchObject({ ready: true, copilot: true, claude: false, kiro: false });
  });
  it('is what the page’s setup dialog asks for, and a broken .mcp.json is left alone', async () => {
    expect(await prepare(root, { copilot: true })).toBeNull(); expect(existsSync(join(root, RULES))).toBe(true);
    put('.mcp.json', '{ not json'); expect(await prepare(root, { copilot: true })).toMatch(/Copilot/); expect(get('.mcp.json')).toBe('{ not json');
  });
  it('leaves Claude’s entry as it was, whichever is set up first', () => {
    initClaude(root, PKG); const before = server(); initCopilot(root, PKG);
    expect(server()).toMatchObject({ command: before.command, args: before.args, env: { DOPPEL_AI: 'Claude' } }); initClaude(root, PKG); expect(server()).toMatchObject({ type: 'stdio', tools: ['*'], env: { DOPPEL_AI: 'Claude' } });
  });
  it('gives a tool server that starts in the project as it is written', () => {
    initCopilot(root, PKG); const s = server();
    const asks = [{ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } }, { jsonrpc: '2.0', id: 2, method: 'tools/list' }];
    const out = spawnSync(process.execPath, s.args, { cwd: root, env: { ...process.env, ...s.env }, input: `${asks.map((a) => JSON.stringify(a)).join('\n')}\n`, encoding: 'utf8', timeout: 20000 }).stdout;
    expect(out).toContain('publish_proposal'); expect(out).toContain('check_drift');
  });
});
