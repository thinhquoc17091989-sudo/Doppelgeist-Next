/**
 * Which AI a project's requests go to: Kiro, as always, or Claude. Each person chooses for themselves (.doppel/ai.json is
 * not committed). Without a choice it is Kiro, unless the project is set up for Claude alone.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const KIRO_RULES = '.kiro/steering/architecture.md', CLAUDE_RULES = '.claude/doppel/architecture.md';
/** Copilot can be set up to follow the architecture, but the page cannot send it requests (bin/init-copilot.mjs). */
export const COPILOT_RULES = '.github/doppel/architecture.md';
const fileOf = (root) => join(root, '.doppel', 'ai.json');
/** Which of the two the project is set up for (bin/init.mjs, bin/init-claude.mjs). */
export const setUpFor = (root) => ({ kiro: existsSync(join(root, KIRO_RULES)), claude: existsSync(join(root, CLAUDE_RULES)) });
export function aiOf(root) {
  try { const { use } = JSON.parse(readFileSync(fileOf(root), 'utf8')); if (use === 'kiro' || use === 'claude') return use; } catch { /* not chosen */ }
  const s = setUpFor(root); return s.claude && !s.kiro ? 'claude' : 'kiro';
}
export function chooseAi(root, use) { mkdirSync(join(root, '.doppel'), { recursive: true }); writeFileSync(fileOf(root), `${JSON.stringify({ use: use === 'claude' ? 'claude' : 'kiro' })}\n`); }
/** A request as Claude gets it: its own copy of the rules. */
export const forClaude = (request) => String(request).split(KIRO_RULES).join(CLAUDE_RULES);
