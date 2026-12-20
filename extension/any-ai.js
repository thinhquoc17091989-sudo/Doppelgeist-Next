/**
 * Doppelgeist without Kiro: a first architecture from whatever AI the person already uses.
 *
 * In Kiro, steering, hooks and the MCP server make Kiro propose the architecture by itself.
 * Plain VS Code has none of that, and asking someone to set up an MCP server or a custom agent
 * before they have seen a single diagram loses them. So the way in is one command: it writes a
 * guide into the project and puts a one-line prompt on the clipboard. Any AI that can read the
 * project (Copilot, Claude Code, Cursor, Codex) follows the guide and writes proposals.md, which
 * the review server already watches: the review opens with the map, and the person approves it.
 *
 * Kept free of the IDE so it can be tested on its own.
 */
const fs = require('fs');
const path = require('path');

/** Where the guide goes in the project. Under .doppel/, beside Doppelgeist's other files. */
const GUIDE_REL = '.doppel/ai/map-architecture.md';

/** What the person pastes into their AI. */
const PROMPT = `Read ${GUIDE_REL} in this project and follow it.`;

/** Said once, in an editor that is not Kiro: what works, and what needs Kiro. */
const WITHOUT_KIRO = 'Doppelgeist without Kiro: review, approve, the code-changed card, export and publish work. '
  + 'Needs Kiro: the drift check before every prompt, design proposals without asking, Ghost sketches and code generation. '
  + 'For a first architecture, map this project with the AI you use.';

/** Whether the editor is Kiro, from vscode.env.appName. */
function isKiro(appName) {
  return /\bkiro\b/i.test(String(appName ?? ''));
}

/** The guide as shipped with the extension. */
function guideText(dir = __dirname) {
  return fs.readFileSync(path.join(dir, 'map-architecture.md'), 'utf8');
}

/** Writes the guide into the project, always the shipped version; returns its absolute path. */
function writeGuide(root, text = guideText()) {
  const file = path.join(root, ...GUIDE_REL.split('/'));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return file;
}

/** Whether the project has an approved diagram yet (any .md under architecture/). */
function hasArchitecture(root) {
  const dir = path.join(root, 'architecture');
  const walk = (d) => {
    let entries = [];
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch { return false; }
    return entries.some((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md')));
  };
  return walk(dir);
}

module.exports = { GUIDE_REL, PROMPT, WITHOUT_KIRO, isKiro, guideText, writeGuide, hasArchitecture };
