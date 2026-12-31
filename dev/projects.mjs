/**
 * Architecture for any tool on this computer, from the ghosts page or the backlog: whether a project has one,
 * having a session draw the first map, and opening its page without that project's VS Code window.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { keyOf } from './backlog.mjs';

const HERE = resolve(dirname(fileURLToPath(import.meta.url)), '..'), GUIDE = '.doppel/ai/map-architecture.md';
const read = (f) => { try { return readFileSync(f, 'utf8'); } catch { return ''; } };
const diagrams = (d) => { try { return readdirSync(d, { withFileTypes: true }).some((e) => (e.isDirectory() ? diagrams(join(d, e.name)) : e.name.endsWith('.md'))); } catch { return false; } };
/** 'on': an approved diagram. 'check': a proposal waits to be looked at. 'no': neither, and that is fine. */
export const archOf = (folder) => (diagrams(join(folder, 'architecture')) ? 'on' : ['proposals.md', 'doppel/proposals.md'].some((f) => read(join(folder, f)).includes('```mermaid')) ? 'check' : 'no');

/** Whether a proposal with a drawing waits there: the first map, or a change to it. */
export const waitsIn = (folder) => ['proposals.md', 'doppel/proposals.md'].some((f) => read(join(folder, f)).includes('```mermaid'));

/** The files of a project's diagrams, each by its path under architecture/. */
const filesOf = (d, rel = '') => { try { return readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesOf(join(d, e.name), `${rel}${e.name}/`) : e.name.endsWith('.md') ? [`${rel}${e.name}`] : [])).sort(); } catch { return []; } };
const when = (f) => { try { return statSync(f).mtimeMs; } catch { return 0; } };
/** The diagram a project's map starts with: the one with the most diagrams inside it. A proposal when nothing is approved yet, null without either. */
export function mapOf(folder) {
  const dir = join(folder, 'architecture'), all = filesOf(dir), own = all.filter((f) => f !== 'platform.md' && !/\.(state|seq|activity)\.md$/i.test(f)), inside = (f) => all.filter((x) => x.startsWith(`${f.slice(0, -3)}/`)).length;
  const main = [...own].sort((a, b) => a.split('/').length - b.split('/').length || inside(b) - inside(a))[0] ?? all[0]; if (main) return { text: read(join(dir, main)).slice(0, 2e5), count: all.length, at: Math.max(...all.map((f) => when(join(dir, f)))) };
  for (const f of ['proposals.md', 'doppel/proposals.md']) { const l = read(join(folder, f)).split(/^(?=# )/m).filter((x) => x.includes('```mermaid')); if (l.length) return { text: l[0].slice(0, 2e5), count: l.length, at: when(join(folder, f)) }; } return null;
}

export const ASK_MAP = `Read ${GUIDE} in this project and follow it. Change no code. When proposals.md is written, tell me in short what you found and what I should look at.`;
/** Puts the guide in the project; `kiro`, `claude` and `copilot` add what each of them needs as well. */
export async function prepare(folder, { kiro = false, claude = false, copilot = false } = {}) {
  const f = join(folder, GUIDE); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, read(join(HERE, 'extension', 'map-architecture.md')));
  if (kiro) { const { runInit } = await import('../bin/init.mjs'), r = runInit(folder, HERE); if (r.failed?.length) return `Kiro's files could not all be written: ${r.failed.join(', ')}`; }
  if (claude) { const { initClaude } = await import('../bin/init-claude.mjs'), r = initClaude(folder, HERE); if (r.failed.length) return `Not everything for Claude could be written: ${r.failed.join(' ')}`; }
  if (copilot) { const { initCopilot } = await import('../bin/init-copilot.mjs'), r = initCopilot(folder, HERE); if (r.failed.length) return `Not everything for Copilot could be written: ${r.failed.join(' ')}`; } return null;
}

const open = new Map();
/** The address of a project's own page. It is served from here until Doppelgeist stops; `root` is the project this one already serves. */
export async function projectUrl(folder, { root = '', port = 5190, start, framedBy, openIde } = {}) {
  if (root && keyOf(root) === keyOf(folder)) return './'; if (!existsSync(folder)) throw new Error(`${folder} is gone.`); const k = keyOf(folder);
  if (!open.has(k)) { const go = start ?? (await import('../bin/serve.mjs')).startDoppel; const s = go({ root: folder, packageDir: HERE, port, autoOpen: false, part: true, framedBy, openIde }); open.set(k, s); s.catch(() => open.delete(k)); }
  return (await open.get(k)).url;
}
export async function closeProjects() { const l = [...open.values()]; open.clear(); await Promise.allSettled(l.map(async (s) => (await s).close())); }
