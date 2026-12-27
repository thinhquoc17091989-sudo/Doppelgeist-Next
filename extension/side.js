/**
 * The side bar's panel: a button that opens Doppelgeist, and three numbers of the last seven days. The numbers are
 * read straight from Claude Code's records (dev/stats.mjs), so looking at them starts no server.
 */
const vscode = require('vscode');
const path = require('path');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

const VIEW = 'doppel.sideView';

function page(nonce) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
<style nonce="${nonce}">
  body { padding: 10px 14px; font: var(--vscode-font-size) var(--vscode-font-family); color: var(--vscode-foreground); }
  button { width: 100%; border: 0; border-radius: 3px; padding: 7px; cursor: pointer; font: inherit; font-weight: 600;
    background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
  button:hover { background: var(--vscode-button-hoverBackground); }
  h2 { font-size: 11px; font-weight: 600; text-transform: uppercase; color: var(--vscode-descriptionForeground); margin: 16px 0 6px; }
  div { display: flex; justify-content: space-between; padding: 4px 0; border-bottom: 1px solid var(--vscode-panel-border, transparent); }
  b { font-size: 15px; font-variant-numeric: tabular-nums; }
  a { display: inline-block; margin-top: 10px; color: var(--vscode-textLink-foreground); cursor: pointer; text-decoration: none; }
</style>
</head>
<body>
  <button id="open">Open DoppelGeist</button>
  <h2>Last 7 days</h2>
  <div><span>Requests</span><b id="requests">…</b></div>
  <div><span>Files edited</span><b id="files">…</b></div>
  <div><span>Commits</span><b id="commits">…</b></div>
  <a id="stats" tabindex="0" role="link">All statistics and search</a>
  <script nonce="${nonce}">
    const ide = acquireVsCodeApi();
    for (const id of ['open', 'stats']) document.getElementById(id).onclick = () => ide.postMessage({ type: id });
    document.getElementById('stats').onkeydown = (e) => { if (e.key === 'Enter') ide.postMessage({ type: 'stats' }); };
    addEventListener('message', (e) => { for (const k of ['requests', 'files', 'commits']) document.getElementById(k).textContent = e.data[k]; });
  </script>
</body>
</html>`;
}

function register(context, { say }) {
  const stats = () => import(pathToFileURL(path.join(context.extensionPath, 'doppel', 'dev', 'stats.mjs')).href);
  context.subscriptions.push(vscode.window.registerWebviewViewProvider(VIEW, {
    resolveWebviewView(view) {
      view.webview.options = { enableScripts: true };
      view.webview.onDidReceiveMessage((msg) => {
        if (msg && msg.type === 'open') vscode.commands.executeCommand('doppel.start');
        if (msg && msg.type === 'stats') vscode.commands.executeCommand('doppel.openStats');
      });
      view.webview.html = page(crypto.randomBytes(16).toString('hex'));
      const show = async () => {
        if (!view.visible) return;
        try { const s = await stats(); view.webview.postMessage(s.totals(await s.readStats())); }
        catch (err) { say(`side bar: ${err && err.message ? err.message : err}`); }
      };
      const every = setInterval(show, 60000);
      view.onDidChangeVisibility(show);
      view.onDidDispose(() => clearInterval(every));
      // After the page's script is listening
      setTimeout(show, 500);
    },
  }));
}

module.exports = { register, page, VIEW };
