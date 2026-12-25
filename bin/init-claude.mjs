/**
 * The same setup as bin/init.mjs, for Claude Code. Kiro's files are not touched, and a project can have both.
 *
 *   .claude/rules/doppel.md          a short rule Claude Code reads in every session
 *   .claude/doppel/architecture.md   the full rules, the ones Kiro's steering has, read when they are needed
 *   .claude/doppel/run.mjs           runs Doppelgeist's scripts without naming its folder (bin/project-run.mjs)
 *   .claude/settings.json            the hooks, and leave to use Doppelgeist's own tools: added to what is there
 *   .mcp.json                        the server with check_drift and publish_proposal: added to what is there
 *
 * Kiro reads its whole steering in every session. Claude Code advises short rules, so it gets a page and the rest on demand.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { architectureChanged, shared, STEERING, STEERING_VERSION } from './init.mjs';
import { installLauncher } from './project-launcher.mjs';
import { CLAUDE_RULES } from './which-ai.mjs';

const DIR = '.claude/doppel', RUN = `${DIR}/run.mjs`, SHORT = '.claude/rules/doppel.md', SETTINGS = '.claude/settings.json', MCP = '.mcp.json';
/** Which edition of the rules this is: the steering's, and Claude's own part of them. Raise EDITION when only that part changes. */
const EDITION = 1, VERSION = `${STEERING_VERSION}.${EDITION}`, MARK = /<!--\s*doppel-rules:\s*(\d+)\.(\d+)\s*-->/;
const older = (text) => { const m = MARK.exec(text); return m ? Number(m[1]) < STEERING_VERSION || (Number(m[1]) === STEERING_VERSION && Number(m[2]) < EDITION) : null; };

/** One of Doppelgeist's scripts as the project runs it: through the launcher, or by its path when it is installed inside the project. */
const scriptOf = (root, pkg) => (rel) => { const at = relative(root, join(pkg, rel)).split('\\').join('/'); return at.startsWith('..') || /^[a-z]:/i.test(at) ? [RUN, rel] : [at]; };

/** The full rules: Kiro's steering, without what only Kiro understands. */
export function fullRules(record) {
  const swaps = [
    [/^---\n[\s\S]*?\n---\n/, ''],
    [/<!-- doppel-steering: \d+ -->/, `<!-- doppel-rules: ${VERSION} -->`],
    ['#[[folder:architecture]]', 'Read the files in `architecture/` that your task touches, and `architecture/platform.md` when there is one.'],
    ['(see .kiro/hooks/on-architecture-change.json for the exact command)', `(\`node ${record} <element-id>\`)`],
    // Specs are Kiro's: how to write one is of no use here.
    [/\n## Writing the Architecture section of a spec design\n[\s\S]*$/, '\n'],
  ];
  let text = STEERING;
  for (const [from, to] of swaps) {
    const next = text.replace(from, () => to);
    if (next === text) throw new Error(`Claude's rules: the steering no longer has ${from}`);
    text = next;
  }
  return `${text.trimEnd()}\n`;
}

/** The page every session reads. */
export const shortRules = (record) => `<!-- doppel-rules: ${VERSION} -->
# Architecture (Doppelgeist)

The architecture a person approved for this project is in \`architecture/*.md\`. They review and approve
changes to it in Doppelgeist.

- Before you add, remove or restructure a part of the system, read the diagram it belongs to. A small fix
  inside a part needs none of this.
- A change to the design is proposed first: write it to \`.doppel/draft.md\`, check it with the
  \`check_diagrams\` tool, publish it with \`publish_proposal\`, say that it waits for review, and stop.
  Code for it comes after it is approved.
- Do not edit the diagrams in \`architecture/\` yourself: they change when a person approves a proposal.
- Code you write for a block is wrapped in \`@doppel:begin\` and \`@doppel:end\` markers, then recorded with
  \`node ${record} <element-id>\`. Never write a hash into trace.json yourself.
- When you are told that code and architecture differ, say so to the person. Fix it only when it belongs to
  what you were asked to do.

**Read \`${CLAUDE_RULES}\` in full before you draft a proposal, map a project or write code for a block.**
It has the file format, the size limits and the marker rules.
`;

/** What Claude Code runs for Doppelgeist, by event. Started without a shell, so it works the same on every computer. */
function ourHooks(script) {
  const hook = (mode) => { const [first, ...rest] = script('bin/cli-hook.mjs'); return { type: 'command', command: 'node', args: [`\${CLAUDE_PROJECT_DIR}/${first}`, ...rest, mode, '--claude'], timeout: 20 }; };
  return {
    UserPromptSubmit: { hooks: [hook('prompt')] },
    PostToolUse: { matcher: 'Edit|Write|MultiEdit', hooks: [hook('after-tool')] },
    Stop: { hooks: [hook('stop')] },
  };
}
const isOurs = (h) => h?.type === 'command' && [h.command, ...(Array.isArray(h.args) ? h.args : [])].join(' ').includes('cli-hook.mjs');
const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

/** Adds Doppelgeist's part to a project's Claude Code settings. Everything else in them stays; null when their shape is not one we know. */
export function mergeSettings(settings, script) {
  if (!isObject(settings) || (settings.hooks !== undefined && !isObject(settings.hooks)) || (settings.permissions !== undefined && !isObject(settings.permissions))) return null;
  const out = structuredClone(settings), hooks = (out.hooks ??= {});
  for (const [event, group] of Object.entries(ourHooks(script))) {
    const has = hooks[event] ?? []; if (!Array.isArray(has)) return null;
    if (has.some((g) => JSON.stringify(g) === JSON.stringify(group)) && has.flatMap((g) => g?.hooks ?? []).filter(isOurs).length === 1) continue;
    hooks[event] = [...has.map((g) => (Array.isArray(g?.hooks) && g.hooks.some(isOurs) ? { ...g, hooks: g.hooks.filter((h) => !isOurs(h)) } : g)).filter((g) => !Array.isArray(g?.hooks) || g.hooks.length), group];
  }
  const add = (at, key, wanted) => { const has = at[key] ?? []; if (!Array.isArray(has)) return false; const missing = wanted.filter((w) => !has.includes(w)); if (missing.length) at[key] = [...has, ...missing]; return true; };
  if (!add((out.permissions ??= {}), 'allow', ['mcp__doppel-drift', `Bash(node ${script('mcp/update-trace.mjs').join(' ')} *)`])) return null;
  // Asked for once with the folder itself, as the hooks above are. A person who switched it off keeps it off.
  if (!(Array.isArray(out.disabledMcpjsonServers) && out.disabledMcpjsonServers.includes('doppel-drift')) && !add(out, 'enabledMcpjsonServers', ['doppel-drift'])) return null;
  return out;
}

/** Writes the setup into a project. The same report as runInit. */
export function initClaude(projectRoot, packageDir) {
  const created = [], skipped = [], merged = [], failed = [], updated = [], pkg = resolve(packageDir), script = scriptOf(projectRoot, pkg);
  const put = (rel, text) => { const abs = join(projectRoot, rel); mkdirSync(dirname(abs), { recursive: true }); writeFileSync(abs, text); };
  const write = (rel, text) => { if (existsSync(join(projectRoot, rel))) skipped.push(rel); else { put(rel, text); created.push(rel); } };
  if (script('mcp/server.mjs')[0] === RUN) for (const rel of installLauncher(projectRoot, pkg, undefined, DIR)) created.push(rel);
  shared(projectRoot, { write, created, skipped, merged });

  // The rules are Doppelgeist's to keep current, but people edit them too: only an older one of ours is replaced, and it is kept.
  const record = script('mcp/update-trace.mjs').join(' ');
  for (const [rel, text, bak] of [[CLAUDE_RULES, fullRules(record), `${DIR}/architecture.md.bak`], [SHORT, shortRules(record), `${DIR}/rules.md.bak`]]) {
    const abs = join(projectRoot, rel); if (!existsSync(abs)) { write(rel, text); continue; }
    const have = readFileSync(abs, 'utf8'), old = older(have);
    if (old) { put(bak, have); put(rel, text); updated.push(`${rel} — rules updated; the old one is kept as ${bak}`); } else skipped.push(old === null ? `${rel} (your own rules; Doppelgeist did not replace it)` : rel);
  }

  const merge = (rel, change, byHand) => {
    const abs = join(projectRoot, rel), had = existsSync(abs); let now = {};
    // A file that cannot be read is left alone: losing someone's settings over a comma would be far worse than asking.
    if (had) { try { now = JSON.parse(readFileSync(abs, 'utf8').replace(/^\uFEFF/, '')); } catch { failed.push(`${rel} — it is not valid JSON, so it was left as it is. ${byHand}`); return; } }
    const next = change(now); if (!next) { failed.push(`${rel} — it is written in a way Doppelgeist does not know, so it was left as it is. ${byHand}`); return; }
    if (had && JSON.stringify(next) === JSON.stringify(now)) { skipped.push(rel); return; }
    put(rel, `${JSON.stringify(next, null, 2)}\n`); (had ? merged : created).push(rel);
  };
  merge(SETTINGS, (s) => mergeSettings(s, script), 'Correct it and set up again to get the hooks.');
  merge(MCP, (m) => (!isObject(m) || (m.mcpServers !== undefined && !isObject(m.mcpServers)) ? null
    : { ...m, mcpServers: { ...m.mcpServers, 'doppel-drift': { ...m.mcpServers?.['doppel-drift'], command: 'node', args: script('mcp/server.mjs'), env: { ...m.mcpServers?.['doppel-drift']?.env, DOPPEL_AI: 'Claude' } } } }), 'Correct it and set up again to get Doppelgeist’s tools.');
  return { created, skipped, merged, failed, updated, projectRoot };
}

/** What a newer Doppelgeist would change in this project's setup for Claude: nothing when it has none. Read only. */
export function claudeOutdated(projectRoot) {
  const read = (rel) => { try { return readFileSync(join(projectRoot, rel), 'utf8'); } catch { return ''; } };
  if (!existsSync(join(projectRoot, CLAUDE_RULES))) return [];
  const out = []; if (older(read(CLAUDE_RULES)) || older(read(SHORT))) out.push('Claude’s rules');
  if (!read(SETTINGS).includes('cli-hook.mjs')) out.push('Claude’s hooks');
  if (!read(MCP).includes('doppel-drift')) out.push('Claude’s tools');
  return out;
}

/** What Claude is told after it changed an approved diagram itself: the words Kiro's hook has. */
export const changedNote = (projectRoot, packageDir) => architectureChanged(CLAUDE_RULES, scriptOf(projectRoot, resolve(packageDir))('mcp/update-trace.mjs').join(' '));
