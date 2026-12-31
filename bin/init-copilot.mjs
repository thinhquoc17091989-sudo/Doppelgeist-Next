/**
 * The setup for GitHub Copilot, in VS Code and in its command-line tool. Kiro's and Claude Code's files are not touched,
 * and a project can have all three.
 *
 *   .github/instructions/doppel.instructions.md   a short rule Copilot reads with every request
 *   .github/doppel/architecture.md                the full rules, read when they are needed
 *   .github/doppel/run.mjs                        runs Doppelgeist's scripts without naming its folder
 *   .mcp.json                                     the server with check_drift and publish_proposal: added to what is there
 *
 * Files of its own, so a project's copilot-instructions.md and AGENTS.md stay as their people wrote them. No hooks yet:
 * how Copilot runs them is not the way Claude Code does, and it has not been tried here.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fullRules, shortRules } from './init-claude.mjs';
import { shared, STEERING_VERSION } from './init.mjs';
import { installLauncher } from './project-launcher.mjs';
import { CLAUDE_RULES, COPILOT_RULES } from './which-ai.mjs';

const DIR = '.github/doppel', RUN = `${DIR}/run.mjs`, SHORT = '.github/instructions/doppel.instructions.md', MCP = '.mcp.json';
const MARK = /<!--\s*doppel-rules:\s*(\d+)\.\d+\s*-->/;
const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

/** Writes the setup into a project. The same report as runInit. */
export function initCopilot(projectRoot, packageDir) {
  const created = [], skipped = [], merged = [], failed = [], updated = [], pkg = resolve(packageDir);
  const script = (rel) => { const at = relative(projectRoot, join(pkg, rel)).split('\\').join('/'); return at.startsWith('..') || /^[a-z]:/i.test(at) ? [RUN, rel] : [at]; };
  const put = (rel, text) => { const abs = join(projectRoot, rel); mkdirSync(dirname(abs), { recursive: true }); writeFileSync(abs, text); };
  const write = (rel, text) => { if (existsSync(join(projectRoot, rel))) skipped.push(rel); else { put(rel, text); created.push(rel); } };
  if (script('mcp/server.mjs')[0] === RUN) for (const rel of installLauncher(projectRoot, pkg, undefined, DIR)) created.push(rel);
  shared(projectRoot, { write, created, skipped, merged });

  const record = script('mcp/update-trace.mjs').join(' ');
  const short = `---\napplyTo: '**'\ndescription: The approved architecture of this project (Doppelgeist)\n---\n${shortRules(record).split(CLAUDE_RULES).join(COPILOT_RULES)}`;
  for (const [rel, text, bak] of [[COPILOT_RULES, fullRules(record), `${DIR}/architecture.md.bak`], [SHORT, short, `${DIR}/rules.md.bak`]]) {
    const abs = join(projectRoot, rel); if (!existsSync(abs)) { write(rel, text); continue; }
    const have = readFileSync(abs, 'utf8'), at = MARK.exec(have);
    if (at && Number(at[1]) < STEERING_VERSION) { put(bak, have); put(rel, text); updated.push(`${rel} — rules updated; the old one is kept as ${bak}`); } else skipped.push(at ? rel : `${rel} (your own rules; Doppelgeist did not replace it)`);
  }

  // Claude Code reads the same file. An entry that is there already is its own, and stays as it is but for what Copilot needs.
  const abs = join(projectRoot, MCP), had = existsSync(abs); let now = {};
  if (had) { try { now = JSON.parse(readFileSync(abs, 'utf8').replace(/^\uFEFF/, '')); } catch { failed.push(`${MCP} — it is not valid JSON, so it was left as it is. Correct it and set up again to get the tools.`); return { created, skipped, merged, failed, updated, projectRoot }; } }
  if (!isObject(now) || (now.mcpServers !== undefined && !isObject(now.mcpServers))) failed.push(`${MCP} — it is written in a way Doppelgeist does not know, so it was left as it is.`);
  else {
    const ours = now.mcpServers?.['doppel-drift'];
    const entry = { type: 'stdio', tools: ['*'], ...(ours ?? { command: 'node', args: script('mcp/server.mjs'), env: { DOPPEL_AI: 'Copilot' } }) };
    const next = { ...now, mcpServers: { ...now.mcpServers, 'doppel-drift': entry } };
    if (had && JSON.stringify(next) === JSON.stringify(now)) skipped.push(MCP); else { put(MCP, `${JSON.stringify(next, null, 2)}\n`); (had ? merged : created).push(MCP); }
  }
  return { created, skipped, merged, failed, updated, projectRoot };
}
