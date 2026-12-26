/**
 * Gives every Claude Code session the "add to backlog" tool, once the person asks for it. Claude Code keeps the
 * command it starts, and the extension's folder changes with every version, so the tool is copied to
 * ~/.doppelgeist/tool and registered there. The copy is refreshed whenever Doppelgeist starts.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findClaude } from './chat.mjs';

export const NAME = 'doppelgeist-backlog';
const HERE = resolve(dirname(fileURLToPath(import.meta.url)), '..'), FILES = ['mcp/backlog.mjs', 'dev/backlog.mjs'], place = (home) => join(home, '.doppelgeist', 'tool');

/** Whether Claude Code knows the tool. Its settings are only read. */
export function hasTool({ home = homedir() } = {}) { try { return !!JSON.parse(readFileSync(join(home, '.claude.json'), 'utf8')).mcpServers?.[NAME]; } catch { return false; } }
/** Node.js by its full path: a name alone could be found in the project's folder first. */
export function findNode({ path = process.env.PATH ?? '', platform = process.platform, exists = existsSync } = {}) { return path.split(delimiter).filter((d) => isAbsolute(d)).map((d) => join(d, platform === 'win32' ? 'node.exe' : 'node')).find((p) => exists(p)) ?? null; }
/** What gives a session Doppelgeist starts the tool, with nothing written to the person's settings. Empty when they turned it on for every session, or without Node.js. */
export function ownTool({ home = homedir(), node = findNode() } = {}) { return hasTool({ home }) || !node ? [] : ['--mcp-config', JSON.stringify({ mcpServers: { [NAME]: { command: node, args: [join(HERE, FILES[0])] } } })]; }
/** Writes the tool's files where they differ. */
export function copyTool({ home = homedir() } = {}) { for (const f of FILES) { const to = join(place(home), f), now = readFileSync(join(HERE, f), 'utf8'); if (existsSync(to) && readFileSync(to, 'utf8') === now) continue; mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, now); } return join(place(home), FILES[0]); }
export function refreshTool(o = {}) { try { if (hasTool(o)) copyTool(o); } catch { /* the older copy still works */ } }

/** Adds it to the person's own Claude Code settings, through Claude Code itself. Returns why not, or null. */
export function installTool({ home = homedir(), claude = findClaude(), run = spawnSync } = {}) {
  if (hasTool({ home })) { copyTool({ home }); return null; } if (!claude) return 'Claude Code was not found. Install its VS Code extension first.';
  if (run('node', ['--version'], { windowsHide: true }).status !== 0) return 'Node.js was not found. The tool needs it: install it from nodejs.org, then try again.';
  const r = run(claude, ['mcp', 'add', '--scope', 'user', NAME, '--', 'node', copyTool({ home })], { encoding: 'utf8', windowsHide: true, timeout: 30000 });
  return r.status === 0 ? null : `Claude Code did not add it: ${String(r.stderr || r.error?.message || r.stdout || 'no reason given').trim().slice(0, 300)}`;
}
