/**
 * The Hunt inside the editor: a strip under the AI chat, and a line in the status bar when a commit strikes.
 *
 * A chat sits in one of two places. As an editor tab, the strip is a low editor group below it. In the side bar, it is
 * a view in the same container; that view stays hidden until someone asks for it, so nobody's side bar changes alone.
 *
 * Commits have to be noticed while no page shows the Hunt, so this window counts the work itself when no page does.
 * Only once the person has opened the Hunt before: until then no session is read.
 */
const vscode = require('vscode');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const VIEW = 'doppel.hunt', HEIGHT = 200, LOOK = 5000, HOT = 10000;
const FOCUS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'];
const run = (command, ...args) => vscode.commands.executeCommand(command, ...args);

/**
 * An editor layout with its leaf number `n` (from 0) at `height`, taking from or giving to the one before it.
 * Rows and columns take turns with every level; null when that leaf does not lie under another one.
 */
function withHeight(layout, n, height) {
  let at = -1, done = false;
  const walk = (groups, rows) => groups.map((g, i) => {
    if (g.groups) return { ...g, groups: walk(g.groups, !rows) };
    if (++at === n && rows && i > 0) done = true;
    return { ...g };
  });
  const out = { ...layout, groups: walk(layout.groups, layout.orientation === 1) }; if (!done) return null;
  at = -1;
  const size = (groups) => groups.forEach((g, i) => {
    if (g.groups) { size(g.groups); return; }
    if (++at !== n) return;
    const above = groups[i - 1], all = (above.size ?? 0) + (g.size ?? 0); if (all < height * 2) return; // Too little room: halves, as the editor made them
    above.size = all - height; g.size = height;
  });
  size(out.groups); return out;
}

/** The group with a chat of Claude Code: the one in front if it has one. */
function chatGroup(groups = vscode.window.tabGroups) {
  const isChat = (t) => /claude/i.test(t.input?.viewType ?? ''), all = [...(groups?.all ?? [])];
  return [groups?.activeTabGroup, ...all.filter((g) => g.activeTab && isChat(g.activeTab)), ...all].find((g) => g?.tabs?.some(isChat)) ?? null;
}

function page(url) {
  return `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; frame-src ${new URL(url).origin}; style-src 'unsafe-inline'; script-src 'unsafe-inline';">
<style>html, body { height: 100%; margin: 0; padding: 0; background: #1f2b4a; overflow: hidden; } iframe { width: 100%; height: 100%; border: 0; display: block; }</style></head>
<body><iframe src="${url}" title="The Hunt"></iframe><script>const ide = acquireVsCodeApi(); addEventListener('message', (e) => { if (e.data && e.data.type === 'doppel.ghosts') ide.postMessage(e.data); });</script></body></html>`;
}

/** What the status bar says about what is new in the saved Hunt since `after`, for the tool in `folder`. */
function news(saved, after, folderKey) {
  const mine = (saved.log ?? []).filter((e) => e.tool === folderKey && e.n > after && e.what === 'commit'), last = mine.at(-1);
  return last ? { n: last.n, text: `Commit Strike! ${mine.length > 1 ? `${mine.length} commits` : last.text ? `“${last.text}”` : 'A commit'}` } : null;
}
function calm(game, key) {
  const q = game?.quests?.[key], short = q && (q.name.length > 32 ? `${q.name.slice(0, 31).trimEnd()}…` : q.name);
  if (q) return q.chest ? 'Hunt: a chest to open' : `Hunt: ${short} ${Math.max(1, Math.round((100 * q.hp) / q.max))}%`;
  if (!game?.foe || !game.full) return 'Hunt';
  return `Hunt: ${game.foe} ${Math.max(1, Math.min(100, Math.round((100 * game.hp) / game.full)))}%`;
}

function register(context, { ensureServer, folder, say }) {
  const file = process.env.DOPPELGEIST_HUNT || path.join(os.homedir(), '.doppelgeist', 'hunt.json');
  const fail = (what) => (err) => say(`hunt: ${what} (${err && err.message ? err.message : err})`);
  let panel = null, view = null;

  async function fill(webview) {
    webview.options = { enableScripts: true };
    webview.onDidReceiveMessage((m) => { if (m && m.type === 'doppel.ghosts') run('doppel.openGhosts'); });
    const s = await ensureServer();
    webview.html = s ? page(new URL('hunt.html', s.url).href) : '<body style="font-family:sans-serif;padding:12px">Open a folder to see the Hunt.</body>';
  }
  function own(p) { panel = p; p.onDidDispose(() => { if (panel === p) panel = null; }); return fill(p.webview); }

  async function show() {
    if (panel) { say('hunt: closed'); panel.dispose(); return; } // The same click closes it
    const inBar = async (on) => { await context.globalState.update('doppel.huntView', on); await run('setContext', 'doppel.huntView', on); };
    if (view?.visible) { say('hunt: closed'); await inBar(false); return; }
    const group = chatGroup(); say(`hunt: opened ${group ? 'under the chat tab' : 'in the side bar'}`);
    if (!group) {
      await inBar(true);
      await run(`${VIEW}View.focus`); return;
    }
    const at = FOCUS[(group.viewColumn ?? 1) - 1]; if (at) await run(`workbench.action.focus${at}EditorGroup`);
    await run('workbench.action.newGroupBelow');
    const p = vscode.window.createWebviewPanel(VIEW, 'Hunt', { viewColumn: vscode.ViewColumn.Active, preserveFocus: false }, { enableScripts: true });
    const filled = own(p);
    await run('workbench.action.lockEditorGroup'); // Files that are opened go elsewhere
    const n = (p.viewColumn ?? 0) - 1, layout = n >= 0 ? withHeight(await run('vscode.getEditorLayout'), n, HEIGHT) : null;
    if (layout) await run('vscode.setEditorLayout', layout);
    if (at) await run(`workbench.action.focus${at}EditorGroup`); // Back to the chat
    await filled;
  }

  const bar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 99);
  bar.command = 'doppel.showHunt'; bar.tooltip = 'Show or close the Hunt under your chat';
  context.subscriptions.push(bar,
    vscode.commands.registerCommand('doppel.showHunt', () => show().catch(fail('could not open'))),
    vscode.window.registerWebviewPanelSerializer(VIEW, { deserializeWebviewPanel: (p) => own(p).catch(fail('could not come back')) }),
    vscode.window.registerWebviewViewProvider(`${VIEW}View`, { resolveWebviewView: (v) => { view = v; v.onDidDispose(() => { if (view === v) view = null; }); return fill(v.webview).catch(fail('could not show the view')); } }));
  if (context.globalState.get('doppel.huntView')) run('setContext', 'doppel.huntView', true);

  // ---- noticing commits ----
  const root = folder(); if (!root) return;
  let parts = null, seen = Date.now(), rally = 0, hot = 0, stopped = false, timer = null;
  const paint = (text, loud) => { bar.text = loud ? `$(zap) ${text}` : text; bar.backgroundColor = loud ? new vscode.ThemeColor('statusBarItem.warningBackground') : undefined; if (loud) hot = Date.now() + HOT; bar.show(); };
  async function look() {
    if (!fs.existsSync(file)) { bar.hide(); return; }
    parts ??= await Promise.all(['ghosts', 'hunt', 'sessions'].map((f) => import(pathToFileURL(path.join(context.extensionPath, 'doppel', 'dev', `${f}.mjs`)).href)));
    const [{ ghosts }, { readHunt, countWork, LEASE }, { folderKey }] = parts;
    let s = readHunt(file); const now = Date.now();
    if (!s.owner || now - s.owner.at > LEASE) { countWork({ tools: ghosts(), file }); s = readHunt(file); } // No page is open anywhere
    const key = folderKey(root), hit = news(s, seen, key), until = Number(s.game.rally?.[key]) || 0;
    if (hit) { seen = hit.n; paint(hit.text, true); }
    else if (until > now && until > rally + 1000) paint(`Rally! Double damage for ${Math.max(1, Math.round((until - now) / 60_000))} minutes`, true);
    else if (now > hot) paint(calm(s.game, key), false);
    rally = Math.max(rally, until);
  }
  const again = async () => { try { await look(); } catch (err) { fail('could not look')(err); } if (!stopped) timer = setTimeout(again, LOOK); };
  timer = setTimeout(again, 1000);
  context.subscriptions.push({ dispose() { stopped = true; clearTimeout(timer); } });
}

module.exports = { register, withHeight, chatGroup, news, calm };
