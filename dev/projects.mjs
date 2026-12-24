/**
 * Architecture for any tool on this computer, from the ghosts page or the backlog: whether a project has one,
 * having a session draw the first map, and opening its page without that project's VS Code window.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { keyOf } from './backlog.mjs';

const HERE = resolve(dirname(fileURLToPath(import.meta.url)), '..'), GUIDE = '.doppel/ai/map-architecture.md';
const read = (f) => { try { return readFileSync(f, 'utf8'); } catch { return ''; } };
const diagrams = (d) => { try { return readdirSync(d, { withFileTypes: true }).some((e) => (e.isDirectory() ? diagrams(join(d, e.name)) : e.name.endsWith('.md'))); } catch { return false; } };
/** 'on': an approved diagram. 'check': a proposal waits to be looked at. 'no': neither, and that is fine. */
export const archOf = (folder) => (diagrams(join(folder, 'architecture')) ? 'on' : ['proposals.md', 'doppel/proposals.md'].some((f) => read(join(folder, f)).includes('```mermaid')) ? 'check' : 'no');

export const ASK_MAP = `Read ${GUIDE} in this project and follow it. Change no code. When proposals.md is written, tell me in short what you found and what I should look at.`;
/** Puts the guide in the project; `kiro` adds the rules and hooks Kiro needs as well. */
export async function prepare(folder, { kiro = false } = {}) {
  const f = join(folder, GUIDE); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, read(join(HERE, 'extension', 'map-architecture.md')));
  if (kiro) { const { runInit } = await import('../bin/init.mjs'), r = runInit(folder, HERE); if (r.failed?.length) return `Kiro's files could not all be written: ${r.failed.join(', ')}`; } return null;
}

const open = new Map();
/** The address of a project's own page. It is served from here until Doppelgeist stops; `root` is the project this one already serves. */
export async function projectUrl(folder, { root = '', port = 5190, start } = {}) {
  if (root && keyOf(root) === keyOf(folder)) return './'; if (!existsSync(folder)) throw new Error(`${folder} is gone.`); const k = keyOf(folder);
  if (!open.has(k)) { const go = start ?? (await import('../bin/serve.mjs')).startDoppel; const s = go({ root: folder, packageDir: HERE, port, autoOpen: false, part: true }); open.set(k, s); s.catch(() => open.delete(k)); }
  return (await open.get(k)).url;
}
export async function closeProjects() { const l = [...open.values()]; open.clear(); await Promise.allSettled(l.map(async (s) => (await s).close())); }
