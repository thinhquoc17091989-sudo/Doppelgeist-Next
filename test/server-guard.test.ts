import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error - plain .mjs module, no types, deliberately kept dependency-free
import { startDoppel } from '../bin/serve.mjs';
// @ts-expect-error - plain .mjs module, no types, deliberately kept dependency-free
import { cliTrust, setCliTrust } from '../bin/cli-bridge.mjs';

/** The server listens on this computer only, but the person's browser is on this computer too, with other sites open. */
describe('who may ask the review server', () => {
  let root: string;
  let design: string;
  let server: { port: number; close: () => Promise<void> };

  beforeAll(async () => {
    root = mkdtempSync(join(tmpdir(), 'doppel-guard-'));
    mkdirSync(join(root, 'architecture'));
    design = join(root, 'architecture', 'system.md');
    writeFileSync(design, '```mermaid\nflowchart LR\n  a[A]\n```\n');
    server = await startDoppel({ root, packageDir: process.cwd(), port: 5620, autoOpen: false });
  });
  afterAll(async () => { await server.close(); rmSync(root, { recursive: true, force: true }); });

  /** node:http, not fetch: fetch will not send a Host of our choosing. The event stream never ends, so only its status is read. */
  const ask = (path: string, headers: Record<string, string> = {}, body?: object) => new Promise<number>((done, fail) => {
    const req = request({ host: '127.0.0.1', port: server.port, path, method: body ? 'POST' : 'GET', headers }, (res) => { done(res.statusCode ?? 0); res.destroy(); });
    req.on('error', fail);
    req.end(body ? JSON.stringify(body) : undefined);
  });
  const own = () => `127.0.0.1:${server.port}`;

  it.each([
    ['another website', { origin: 'https://evil.example' }],
    ['another server on this computer', { origin: 'http://127.0.0.1:9' }],
    ['a sandboxed page', { origin: 'null' }],
    ['a site that points its own name here', { host: 'evil.example' }],
  ])('refuses %s, and nothing is deleted', async (_who, headers) => {
    expect(await ask('/api/clean', { 'Content-Type': 'text/plain', ...headers }, { confirm: true })).toBe(403);
    expect(existsSync(design)).toBe(true);
    for (const path of ['/api/run', '/api/generate', '/api/ask-kiro', '/api/approve']) expect(await ask(path, headers, {})).toBe(403);
    for (const path of ['/api/state', '/api/events']) expect(await ask(path, headers)).toBe(403);
  });

  it('may be framed only by its own pages and the editor', async () => {
    const res = await fetch(`http://${own()}/`);
    expect(res.headers.get('content-security-policy')).toBe("frame-ancestors 'self' vscode-webview: vscode-file:");
  });

  it('answers an address it cannot read', async () => { expect(await ask('/%')).toBe(400); });

  it('lets the AI work without asking only when the person said so', () => {
    expect(cliTrust(root)).toBe(false);
    expect(cliTrust(root, true)).toBe(true); // Claude's auto mode
    setCliTrust(root, true);
    expect(cliTrust(root)).toBe(true);
    setCliTrust(root, false);
    expect(cliTrust(root, true)).toBe(false);
  });

  it('answers its own page and the tools on this computer', async () => {
    expect(await ask('/api/state', { origin: `http://${own()}` })).toBe(200);
    expect(await ask('/api/state', { host: `localhost:${server.port}`, origin: `http://localhost:${server.port}` })).toBe(200);
    expect(await ask('/api/state')).toBe(200);
    expect(await ask('/api/events', { origin: `http://${own()}` })).toBe(200);
  });
});
