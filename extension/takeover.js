/**
 * Sending from the Sessions page to a session that is open here closes the Claude Code tab of one session, so it is run from one place.
 * Where there is no such tab to close, the reply says so and the server ends the session's process instead.
 * The page's server leaves a request in ~/.doppelgeist/close-tab (dev/takeover.mjs); the window whose extension host
 * runs that session answers it. A tab is closed only when it shows the session's title.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const DIR = path.join(os.homedir(), '.doppelgeist', 'close-tab');
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const isClaude = (tab) => /claudeVSCodePanel/.test(tab?.input?.viewType ?? '');
/** Claude Code cuts a tab's title short with “…”, and may add spaces to tell two apart. */
function shows(label, title) {
  const l = String(label).replace(/^remote:/, '').trimEnd();
  return l.endsWith('…') ? l.length > 1 && String(title).startsWith(l.slice(0, -1)) : l === String(title).trim();
}

/** Closes the tab of `req.id`. Returns 'closed', or why not. */
async function closeTab(req, vscode, { tries = 10, step = 200 } = {}) {
  const ours = (tab) => !!tab && isClaude(tab) && req.titles.some((t) => shows(tab.label, t));
  const groups = vscode.window.tabGroups;
  if (!groups.all.some((g) => g.tabs.some(ours))) return 'VS Code shows no tab with its name.';
  await vscode.commands.executeCommand('claude-vscode.editor.open', req.id); // Brings the tab of exactly this session to the front
  for (let i = 0; i < tries; i++) {
    await delay(step);
    const tab = groups.activeTabGroup?.activeTab;
    if (ours(tab)) { await groups.close(tab); return 'closed'; }
  }
  return 'Its tab did not come to the front in VS Code.';
}

/** Answers one request file, when it is for this window. */
async function answer(name, { vscode, say, dir = DIR, pid = process.pid, now = Date.now(), seen, timing }) {
  if (!/^[\w-]{1,64}\.json$/.test(name) || seen.has(name)) return null;
  let req;
  try { req = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')); } catch { return null; }
  if (!/^[\w-]{8,64}$/.test(req?.id) || !Array.isArray(req.hosts) || !req.hosts.includes(pid) || !Array.isArray(req.titles) || !(now - req.at < 15000)) return null;
  seen.add(name);
  let did;
  try { did = await closeTab(req, vscode, timing); } catch (err) { did = `VS Code could not close its tab: ${err.message}`; }
  say(`chat here: ${req.id}: ${did}`);
  try { fs.writeFileSync(path.join(dir, `${name.slice(0, -5)}.${pid}.reply`), did); } catch { /* the server gave up */ }
  return did;
}

function register(context, { vscode, say, dir = DIR }) {
  const seen = new Set();
  try {
    fs.mkdirSync(dir, { recursive: true });
    const watcher = fs.watch(dir, (_, name) => { if (name) void answer(String(name), { vscode, say, dir, seen }); });
    watcher.on('error', (err) => say(`chat here: ${err.message}`));
    context.subscriptions.push({ dispose: () => watcher.close() });
  } catch (err) { say(`chat here is off: ${err.message}`); }
}

module.exports = { register, answer, closeTab, shows };
