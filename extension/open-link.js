/**
 * Open the code of an architecture part, or of one of its requirements, from a link
 * (docs/open-code-from-link.md, level 2): a link in Jira, on any machine, even one where Doppelgeist
 * has never been started. No review server or page is needed.
 *
 *   kiro://thinhlamquoc.doppel/open?repo=<https url>&commit=<sha>&block=<id>&req=<Rxx>&file=<path>&line=<n>&at=<line text>
 *
 * The link is untrusted: every part is checked, and nothing in it is ever run. It only says which
 * repository, which part, and which text to look for. The local copy of the repository is found among
 * the open folders, then among copies opened before, else the person clones it, picks it, or opens the
 * file in the browser. The place is found by locate() (src/core/locate.ts), the same finder the export
 * uses, and the editor says how sure it is.
 *
 * Here, not under extension/doppel/: that folder is rebuilt by extension/build.mjs. The pure parts
 * (parse and check a link, normalise a repository address, choose the copy, find the place) take what
 * they need as arguments, and are tested without the editor (test/open-link.test.ts).
 */
const path = require('path');
const fs = require('fs');

const HOSTS = new Set(['github.com', 'gitlab.com', 'bitbucket.org']);
const BLOCK = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$/;
const COMMIT = /^[0-9a-f]{7,40}$/;
const REQ = /^R\d+$/;
const MAX_AT = 200;
const PENDING_MS = 2 * 60 * 1000;

/** What the editor says about how a place was found; nothing when it was marked in the code. */
const HOW_SAYS = {
  marker: '',
  anchor: 'Found by name; this code has no Doppelgeist marks.',
  symbol: 'Found by name; this code has no Doppelgeist marks.',
  phrase: "Best guess from the requirement's words, not marked in code.",
  file: "This part's file; the exact place is not marked.",
  line: 'Opened at the line the link names; the code may have moved since.',
};

/**
 * A repository address as one comparable form, `https://<host>/<owner>/<repo>` in lower case, from
 * an https link or a git remote (`git@github.com:o/r.git`, `ssh://git@host/o/r`). Null when it is not
 * on GitHub, GitLab or Bitbucket. `strict`: only a plain https address, as a link must give.
 */
function normaliseRepo(url, { strict = false } = {}) {
  if (typeof url !== 'string') return null;
  let s = url.trim();
  if (!s || s.length > 300) return null;
  if (!strict) {
    const scp = /^[\w.-]+@([\w.-]+):(.+)$/.exec(s);
    if (scp) s = `https://${scp[1]}/${scp[2]}`;
    else if (/^(ssh|git\+ssh|git):\/\//i.test(s)) s = s.replace(/^[a-z+]+:\/\//i, 'https://');
  }
  let u;
  try { u = new URL(s); } catch { return null; }
  if (u.protocol !== 'https:') return null;
  if (strict && (u.username || u.password || u.port || u.search || u.hash)) return null;
  const host = u.hostname.toLowerCase();
  if (!HOSTS.has(host)) return null;
  const parts = u.pathname.replace(/\/+$/, '').replace(/\.git$/i, '').split('/').filter(Boolean);
  // GitLab groups nest (group/sub/repo); GitHub and Bitbucket are owner/repo.
  if (parts.length < 2 || (host !== 'gitlab.com' && parts.length !== 2)) return null;
  if (parts.some((p) => !/^[A-Za-z0-9_.-]+$/.test(p) || p === '.' || p === '..')) return null;
  return `https://${host}/${parts.join('/')}`.toLowerCase();
}

/** A relative path inside the repository, as a link may name it. */
function safeFile(file) {
  return typeof file === 'string' && file.length > 0 && file.length <= 500
    && !file.startsWith('/') && !/^[A-Za-z]:/.test(file) && !file.includes('\\') && !file.includes('\0')
    && file.split('/').every((seg) => seg && seg !== '..' && seg !== '.');
}

/**
 * The link's parts, checked: `{ link }` or `{ error }` (one sentence). `uri`: `{ path, query }`, as the
 * editor gives a URI. Parts it does not know are ignored.
 */
function parseLink(uri) {
  if (!uri || uri.path !== '/open') return { error: 'This is not a Doppelgeist link to open code: its path is not /open.' };
  let q;
  try { q = new URLSearchParams(uri.query || ''); } catch { return { error: 'The link could not be read.' }; }
  const get = (k) => { const v = q.get(k); return v === null ? undefined : v; };
  const repoRaw = get('repo');
  if (!repoRaw) return { error: 'The link names no repository (repo=).' };
  const repo = normaliseRepo(repoRaw, { strict: true });
  if (!repo) return { error: 'The link\'s repository must be an https address on github.com, gitlab.com or bitbucket.org.' };
  const link = { repo };
  const commit = get('commit');
  if (commit !== undefined) { if (!COMMIT.test(commit)) return { error: 'The link\'s commit is not a commit id.' }; link.commit = commit; }
  const block = get('block');
  if (block !== undefined) { if (!BLOCK.test(block) || block.includes('..')) return { error: 'The link\'s part (block=) is not a Doppelgeist id.' }; link.block = block; }
  const req = get('req');
  if (req !== undefined) { if (!REQ.test(req)) return { error: 'The link\'s requirement (req=) is not one like R12.' }; if (!block) return { error: 'The link names a requirement but not the part it belongs to.' }; link.req = req; }
  const file = get('file');
  if (file !== undefined) { if (!safeFile(file)) return { error: 'The link\'s file must be a path inside the repository.' }; link.file = file; }
  const line = get('line');
  if (line !== undefined) { if (!/^\d{1,7}$/.test(line) || Number(line) < 1) return { error: 'The link\'s line is not a line number.' }; link.line = Number(line); }
  const at = get('at');
  if (at !== undefined) { if (at.length > MAX_AT || /[\r\n\0]/.test(at)) return { error: 'The link\'s line text (at=) is too long or not one line.' }; if (at.trim()) link.at = at; }
  if (!link.block && !link.file) return { error: 'The link names neither a part (block=) nor a file (file=).' };
  return { link };
}

/** The link for a place, as Phase Advisor builds it: parts in a fixed order, `at` cut to 200 characters. */
function buildLink({ scheme = 'vscode', repo, commit, block, req, file, line, at }) {
  const q = new URLSearchParams();
  q.set('repo', repo);
  if (commit) q.set('commit', commit);
  if (block) q.set('block', block);
  if (req) q.set('req', req);
  if (file) q.set('file', file);
  if (line) q.set('line', String(line));
  if (at && at.trim()) q.set('at', at.trim().slice(0, MAX_AT));
  return `${scheme}://thinhlamquoc.doppel/open?${q.toString()}`;
}

/** Where the file is on the host's website, for a person without a copy: github.dev for GitHub. */
function browserUrl(link) {
  const u = new URL(link.repo);
  const repoPath = u.pathname.replace(/^\//, '');
  const ref = link.commit || 'HEAD';
  if (!link.file) return u.hostname === 'github.com' ? `https://github.dev/${repoPath}` : link.repo;
  const file = link.file.split('/').map(encodeURIComponent).join('/');
  if (u.hostname === 'github.com') return `https://github.dev/${repoPath}/blob/${ref}/${file}`;
  if (u.hostname === 'gitlab.com') return `${link.repo}/-/blob/${ref}/${file}${link.line ? `#L${link.line}` : ''}`;
  return `${link.repo}/src/${ref}/${file}${link.line ? `#lines-${link.line}` : ''}`;
}

/** The remote addresses in a `.git/config`'s text. */
function remotesFromGitConfig(text) {
  const out = [];
  let inRemote = false;
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith('[')) { inRemote = /^\[remote\s+"[^"]*"\]$/.test(line); continue; }
    const m = inRemote && /^url\s*=\s*(.+)$/.exec(line);
    if (m) out.push(m[1].trim());
  }
  return out;
}

const samePath = (a, b) => {
  const n = (p) => path.resolve(p).replace(/[\\/]+$/, '');
  return process.platform === 'win32' ? n(a).toLowerCase() === n(b).toLowerCase() : n(a) === n(b);
};

/**
 * Which local copy to open: an open folder whose remote is the repository, else one opened before
 * that still exists. `open`: `[{ folder, remotes }]`; `remembered`: `{ <repo>: [folders] }`. Returns
 * `{ folder, from: 'open' | 'remembered' }` or null, and `remembered` without folders that are gone.
 */
function chooseClone(repo, open, remembered, exists = fs.existsSync) {
  const key = normaliseRepo(repo);
  const kept = {};
  for (const [r, folders] of Object.entries(remembered || {})) {
    const left = (Array.isArray(folders) ? folders : []).filter((f) => typeof f === 'string' && exists(f));
    if (left.length) kept[r] = left;
  }
  for (const o of open || []) if ((o.remotes || []).some((u) => normaliseRepo(u) === key)) return { choice: { folder: o.folder, from: 'open' }, remembered: kept };
  const known = kept[key];
  return { choice: known && known.length ? { folder: known[0], from: 'remembered' } : null, remembered: kept };
}

/** `remembered` with `folder` added for each of its remotes (newest first). */
function remember(remembered, folder, remotes) {
  const out = { ...(remembered || {}) };
  for (const u of remotes || []) {
    const key = normaliseRepo(u);
    if (!key) continue;
    out[key] = [folder, ...(out[key] || []).filter((f) => !samePath(f, folder))].slice(0, 5);
  }
  return out;
}

/** Whether a pending request is for this window: not expired, and its folder or its repository is here. */
function pendingIsHere(pending, here, now = Date.now()) {
  if (!pending || !pending.link || typeof pending.expires !== 'number' || pending.expires < now) return false;
  if (pending.folder && here.some((h) => samePath(h.folder, pending.folder))) return true;
  const key = normaliseRepo(pending.link.repo);
  return here.some((h) => (h.remotes || []).some((u) => normaliseRepo(u) === key));
}

/**
 * The block `id` in a copy's architecture: its element, the view it is drawn in (not as a context
 * pill from the level above), and its requirements' text. `views`: `[{ name, text }]` of
 * architecture/, as readArchitectureFiles gives them.
 */
function findBlock(id, views, core) {
  let best = null;
  for (const v of views) {
    if (/\.(state|seq|activity)\.md$/i.test(v.name) || v.name === 'platform.md') continue;
    let model;
    try { model = core.parseArch(v.text); } catch { continue; }
    const e = model.elements.find((x) => x.id === id);
    if (!e) continue;
    const score = (e.code && e.code.length ? 2 : 0) + (e.detail ? 0 : 1);
    if (!best || score > best.score) best = { score, element: e, view: v.name.replace(/\.md$/i, ''), reqText: new Map(model.requirements.map((r) => [r.id, r.text])) };
  }
  return best;
}

/**
 * Where to open `link` in the copy at `root`: `{ file, from, to, how, atCommit?, note? }`, or
 * `{ error }`. With Doppelgeist's architecture in the copy, the part is found by locate() in the
 * current files, as the export finds it; else the link's `at` is looked for in its file, then its
 * line. When the place is gone from the current files but is in the approved commit (`showAt`), that
 * version is opened. `io`: `{ readFile(rel), exists(rel), listFiles(), archViews(), anchors(), showAt?(rel) }`.
 */
async function findInCopy(link, core, io) {
  const note = [];
  const hasArch = io.exists('.doppel') && io.exists('architecture');
  if (link.block && hasArch) {
    const found = findBlock(link.block, io.archViews(), core);
    if (found) {
      const e = found.element;
      let req = link.req;
      if (req && !(e.req || []).includes(req)) { note.push(`${req} is not a requirement of ${e.name}; this is the part.`); req = undefined; }
      const files = core.filesOf(e, io.listFiles()).filter((p) => !core.isTestFile(p))
        .map((p) => ({ path: p, text: io.readFile(p) })).filter((f) => typeof f.text === 'string');
      const anchors = (io.anchors() || {})[`${found.view}/${e.id}`] || [];
      const r = core.locate({ block: e.id, name: e.name, anchors, ...(req ? { req, reqText: found.reqText.get(req) || '' } : {}) }, files, e.code || []);
      if (r.places.length) {
        const p = (link.file && r.places.find((x) => x.file === link.file)) || r.places[0];
        // A whole file is a weak answer when the link carries the very line: that line, if it is still there, says more.
        if (p.how !== 'file' || !link.at) return { file: p.file, from: p.from, to: p.to, how: p.how, ...(note.length ? { note: note.join(' ') } : {}) };
      } else if (req) {
        note.push(`${req} is not found in the code of ${e.name}; this is the part.`);
        const whole = core.locate({ block: e.id, name: e.name, anchors }, files, e.code || []);
        if (whole.places.length) { const p = whole.places[0]; return { file: p.file, from: p.from, to: p.to, how: p.how, note: note.join(' ') }; }
      }
    } else note.push(`${link.block} is not in this copy's architecture.`);
  }
  if (link.file) {
    const text = io.readFile(link.file);
    if (typeof text === 'string') {
      const hit = link.at ? core.findAnchor(link.at, [{ path: link.file, text }]) : null;
      if (hit) return { file: link.file, from: hit.line, to: hit.line, how: 'anchor', ...(note.length ? { note: note.join(' ') } : {}) };
      if (!link.at && link.line) {
        const last = text.split(/\r?\n/).length;
        const line = Math.min(link.line, last);
        return { file: link.file, from: line, to: line, how: 'line', ...(note.length ? { note: note.join(' ') } : {}) };
      }
    }
    // Gone from the current files: the approved version may still have it.
    if (link.commit && io.showAt) {
      const then = await io.showAt(link.file);
      if (typeof then === 'string') {
        const hit = link.at ? core.findAnchor(link.at, [{ path: link.file, text: then }]) : null;
        const line = hit ? hit.line : link.line ? Math.min(link.line, then.split(/\r?\n/).length) : 1;
        return { file: link.file, from: line, to: line, how: hit ? 'anchor' : 'line', atCommit: true, note: [...note, 'This place is no longer in the current files; this is the approved version.'].join(' ') };
      }
    }
    if (typeof text === 'string') return { file: link.file, from: 1, to: 1, how: 'file', note: [...note, 'The line the link names is not in this file any more.'].join(' ') };
    return { error: [...note, `${link.file} is not in this copy.`].join(' ') };
  }
  return { error: note.join(' ') || 'Nothing to open: the link names no file, and this copy has no Doppelgeist architecture.' };
}

/** Loads the parts of Doppelgeist the finder uses, from the extension's packed copy (`packageDir`). */
async function loadCore(packageDir) {
  const { pathToFileURL } = require('url');
  const load = (rel) => import(pathToFileURL(path.join(packageDir, ...rel.split('/'))).href);
  const [mermaid, locate, codemap, exportModel, arch, mcpCodemap, exp, markers] = await Promise.all([
    load('dist-node/core/mermaid.js'), load('dist-node/core/locate.js'), load('dist-node/core/codemap.js'),
    load('dist-node/core/export-model.js'), load('mcp/arch-files.mjs'), load('mcp/codemap.mjs'), load('dev/export.mjs'),
    load('dist-node/core/markers.js'),
  ]);
  return {
    parseArch: mermaid.parse, locate: locate.locate, findAnchor: codemap.findAnchor, filesOf: codemap.filesOf,
    patternTest: codemap.patternTest, isTestFile: exportModel.isTestFile, scanMarkers: markers.scanMarkers,
    readArchitectureFiles: arch.readArchitectureFiles, listFiles: mcpCodemap.listFiles, behaviourAnchors: exp.behaviourAnchors,
  };
}

/** The file system side of findInCopy, for a copy at `root`. */
function copyIO(root, core, showAt) {
  const abs = (rel) => path.join(root, ...rel.split('/'));
  return {
    exists: (rel) => fs.existsSync(abs(rel)),
    readFile: (rel) => { try { return fs.readFileSync(abs(rel), 'utf8'); } catch { return null; } },
    listFiles: () => core.listFiles(root).map((f) => f.path),
    archViews: () => { try { return core.readArchitectureFiles(path.join(root, 'architecture')); } catch { return []; } },
    anchors: () => { try { return core.behaviourAnchors(root); } catch { return {}; } },
    ...(showAt ? { showAt } : {}),
  };
}

/**
 * The block a file belongs to, as the review's /api/owner says it: the longest code pattern that
 * matches, the deeper view when two are as long.
 */
function ownerOfFile(rel, views, core) {
  let best = null;
  for (const v of views) {
    if (/\.(state|seq|activity)\.md$/i.test(v.name) || v.name === 'platform.md') continue;
    let m;
    try { m = core.parseArch(v.text); } catch { continue; }
    const depth = v.name.split('/').length;
    for (const e of m.elements) for (const p of e.code || []) {
      if (!core.patternTest(p).test(rel)) continue;
      if (!best || p.length > best.len || (p.length === best.len && depth > best.depth)) best = { len: p.length, depth, id: e.id, name: e.name };
    }
  }
  return best;
}

/** The requirement a marked line serves: the nearest @doppel:req tag at or above it in its region. */
function reqAt(text, line, block, core) {
  const scan = core.scanMarkers(text);
  const region = scan.regions.find((r) => r.block === block && r.start <= line && line <= r.end);
  if (!region) return undefined;
  const tag = region.tags.filter((t) => t.line <= line).pop();
  return tag && tag.req.length ? tag.req[0] : undefined;
}

/** The commit `HEAD` names in a copy, from its .git files: no git process. */
function headFromFiles(root) {
  try {
    const gitDir = path.join(root, '.git');
    const head = fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim();
    const ref = /^ref:\s*(.+)$/.exec(head);
    if (!ref) return COMMIT.test(head) ? head : null;
    const loose = path.join(gitDir, ...ref[1].split('/'));
    if (fs.existsSync(loose)) return fs.readFileSync(loose, 'utf8').trim();
    const packed = fs.readFileSync(path.join(gitDir, 'packed-refs'), 'utf8');
    const m = new RegExp(`^([0-9a-f]{40}) ${ref[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'm').exec(packed);
    return m ? m[1] : null;
  } catch { return null; }
}

/* ───────────────────────── The editor side ───────────────────────── */

/**
 * Registers the link handler and "Copy link to this part". `packageDir`: the packed Doppelgeist;
 * `say`: the Output channel's line writer.
 */
function register(context, { packageDir, say = () => {} }) {
  const vscode = require('vscode');
  const pendingFile = path.join(context.globalStorageUri.fsPath, 'pending-link.json');
  let corePromise = null;
  const core = () => (corePromise ??= loadCore(packageDir));

  async function gitApi() {
    const ext = vscode.extensions.getExtension('vscode.git');
    if (!ext) return null;
    try { const exp = ext.isActive ? ext.exports : await ext.activate(); return exp && exp.getAPI ? exp.getAPI(1) : null; } catch { return null; }
  }
  async function repoAt(api, folder) {
    if (!api) return null;
    const hit = api.repositories.find((r) => samePath(r.rootUri.fsPath, folder));
    if (hit) return hit;
    try { return (await api.openRepository(vscode.Uri.file(folder))) || null; } catch { return null; }
  }
  async function remotesOf(api, folder) {
    const repo = await repoAt(api, folder);
    const fromApi = repo ? repo.state.remotes.flatMap((r) => [r.fetchUrl, r.pushUrl]).filter(Boolean) : [];
    if (fromApi.length) return fromApi;
    try { return remotesFromGitConfig(fs.readFileSync(path.join(folder, '.git', 'config'), 'utf8')); } catch { return []; }
  }
  async function openFolders(api) {
    const out = [];
    for (const f of vscode.workspace.workspaceFolders || []) out.push({ folder: f.uri.fsPath, remotes: await remotesOf(api, f.uri.fsPath) });
    return out;
  }
  const readPending = () => { try { return JSON.parse(fs.readFileSync(pendingFile, 'utf8')); } catch { return null; } };
  const writePending = (p) => { fs.mkdirSync(path.dirname(pendingFile), { recursive: true }); fs.writeFileSync(pendingFile, JSON.stringify(p)); };
  const dropPending = () => { try { fs.unlinkSync(pendingFile); } catch { /* none */ } };

  /** Opens `link`: finds the copy (asking when it must), then the place. */
  async function openLink(link) {
    const api = await gitApi();
    const here = await openFolders(api);
    const { choice, remembered } = chooseClone(link.repo, here, context.globalState.get('doppel.clones', {}));
    await context.globalState.update('doppel.clones', remembered);
    let folder = choice && choice.folder;
    if (!folder) {
      const name = link.repo.replace(/^https:\/\//, '');
      const pick = await vscode.window.showInformationMessage(`Doppelgeist: to open this code, Kiro needs a copy of ${name}.`, `Clone ${name}`, 'I have it already…', 'Open in browser');
      if (pick === 'Open in browser') { await vscode.env.openExternal(vscode.Uri.parse(browserUrl(link))); return; }
      if (pick === 'I have it already…') {
        const chosen = await vscode.window.showOpenDialog({ canSelectFolders: true, canSelectFiles: false, canSelectMany: false, openLabel: 'Use this copy' });
        if (!chosen || !chosen.length) return;
        folder = chosen[0].fsPath;
        const remotes = await remotesOf(api, folder);
        if (!remotes.some((u) => normaliseRepo(u) === link.repo)) {
          const go = await vscode.window.showWarningMessage(`Doppelgeist: that folder is not a copy of ${name}.`, 'Use it anyway');
          if (go !== 'Use it anyway') return;
        }
        await context.globalState.update('doppel.clones', remember(remembered, folder, [link.repo]));
      } else if (pick && pick.startsWith('Clone')) {
        // git.clone asks where, then offers to open the copy: the request waits for it, by repository.
        writePending({ link, folder: null, expires: Date.now() + PENDING_MS });
        await vscode.commands.executeCommand('git.clone', link.repo);
        return;
      } else return;
    }
    if (!here.some((h) => samePath(h.folder, folder))) {
      writePending({ link, folder, expires: Date.now() + PENDING_MS });
      say(`link: opening ${folder} in a new window for ${link.repo}`);
      await vscode.commands.executeCommand('vscode.openFolder', vscode.Uri.file(folder), { forceNewWindow: true });
      return;
    }
    await openInCopy(link, folder, api);
  }

  /** Opens the place in the copy at `folder`, this window's, and says how sure it is. */
  async function openInCopy(link, folder, api, fetched = false) {
    const c = await core();
    const repo = await repoAt(api, folder);
    let commitHere = null;
    if (link.commit && repo) { try { await repo.getCommit(link.commit); commitHere = true; } catch { commitHere = false; } }
    const showAt = link.commit && repo && commitHere ? async (rel) => { try { return await repo.show(link.commit, path.join(folder, ...rel.split('/'))); } catch { return null; } } : undefined;
    const found = await findInCopy(link, c, copyIO(folder, c, showAt));
    if (found.error) { vscode.window.showWarningMessage(`Doppelgeist: ${found.error}`); return; }
    const fileUri = vscode.Uri.file(path.join(folder, ...found.file.split('/')));
    const uri = found.atCommit && api ? api.toGitUri(fileUri, link.commit) : fileUri;
    const doc = await vscode.workspace.openTextDocument(uri);
    const last = Math.max(0, doc.lineCount - 1);
    const from = Math.min(found.from - 1, last), to = Math.min(found.to - 1, last);
    const range = new vscode.Range(from, 0, to, doc.lineAt(to).text.length);
    const editor = await vscode.window.showTextDocument(doc, { preview: false, selection: new vscode.Selection(range.start, range.end) });
    editor.revealRange(range, vscode.TextEditorRevealType.InCenter);
    const said = [HOW_SAYS[found.how] || '', found.note || ''].filter(Boolean).join(' ');
    if (said) vscode.window.setStatusBarMessage(`Doppelgeist: ${said}`, 15000);
    say(`link: opened ${found.file}:${found.from}-${found.to} (${found.how}${found.atCommit ? ', approved version' : ''})`);
    if (found.note) vscode.window.showInformationMessage(`Doppelgeist: ${found.note}`);
    if (!link.commit || !repo || found.atCommit) return;
    const head = (repo.state.HEAD && repo.state.HEAD.commit) || headFromFiles(folder);
    if (head && (head.startsWith(link.commit) || link.commit.startsWith(head))) return;
    const short = link.commit.slice(0, 7);
    if (commitHere === false) {
      if (fetched) { vscode.window.showWarningMessage(`Doppelgeist: commit ${short}, where the architecture was approved, is not in this copy even after fetching.`); return; }
      const pick = await vscode.window.showInformationMessage(`Doppelgeist: this is the code now. The architecture was approved at ${short}, which this copy does not have yet.`, 'Fetch');
      if (pick === 'Fetch') { try { await repo.fetch(); } catch (err) { say(`link: fetch failed: ${err && err.message ? err.message : err}`); } return openInCopy(link, folder, api, true); }
      return;
    }
    const pick = await vscode.window.showInformationMessage(`Doppelgeist: this is the code now. The architecture was approved at ${short}.`, 'Show approved version', 'Compare');
    const then = api.toGitUri(fileUri, link.commit);
    if (pick === 'Show approved version') await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(then), { preview: true, viewColumn: vscode.ViewColumn.Beside });
    else if (pick === 'Compare') await vscode.commands.executeCommand('vscode.diff', then, fileUri, `${path.basename(found.file)} (approved ${short} ↔ now)`);
  }

  async function copyLink() {
    const ed = vscode.window.activeTextEditor;
    if (!ed || ed.document.uri.scheme !== 'file') { vscode.window.showInformationMessage('Doppelgeist: open a file of the project first.'); return; }
    const wf = vscode.workspace.getWorkspaceFolder(ed.document.uri);
    if (!wf) { vscode.window.showInformationMessage('Doppelgeist: that file is not in an open folder.'); return; }
    const root = wf.uri.fsPath;
    const rel = path.relative(root, ed.document.uri.fsPath).split(path.sep).join('/');
    const api = await gitApi();
    const remotes = await remotesOf(api, root);
    const repo = remotes.map((u) => normaliseRepo(u)).find(Boolean);
    if (!repo) { vscode.window.showWarningMessage('Doppelgeist: this folder has no GitHub, GitLab or Bitbucket remote, and a link needs one.'); return; }
    const c = await core();
    const views = (() => { try { return c.readArchitectureFiles(path.join(root, 'architecture')); } catch { return []; } })();
    const owner = ownerOfFile(rel, views, c);
    const line = ed.selection.active.line + 1;
    const r = await repoAt(api, root);
    const commit = (r && r.state.HEAD && r.state.HEAD.commit) || headFromFiles(root) || undefined;
    const link = buildLink({
      scheme: vscode.env.uriScheme, repo, commit, block: owner ? owner.id : undefined,
      req: owner ? reqAt(ed.document.getText(), line, owner.id, c) : undefined,
      file: rel, line, at: ed.document.lineAt(line - 1).text,
    });
    await vscode.env.clipboard.writeText(link);
    say(`link: copied ${link}`);
    vscode.window.showInformationMessage(`Doppelgeist: link copied${owner ? ` to ${owner.name}` : ''} (${vscode.env.uriScheme}://…). Paste it in a browser's address bar to try it.`);
  }

  context.subscriptions.push(
    vscode.window.registerUriHandler({
      handleUri: async (uri) => {
        const p = parseLink({ path: uri.path, query: uri.query });
        if (p.error) { vscode.window.showErrorMessage(`Doppelgeist: ${p.error}`); return; }
        say(`link: ${uri.toString(true)}`);
        try { await openLink(p.link); } catch (err) {
          say(`link failed: ${err && err.stack ? err.stack : err}`);
          vscode.window.showErrorMessage('Doppelgeist: could not open that link. See Output > Doppelgeist.');
        }
      },
    }),
    vscode.commands.registerCommand('doppel.copyLink', () => copyLink().catch((err) => {
      say(`copy link failed: ${err && err.stack ? err.stack : err}`);
      vscode.window.showErrorMessage('Doppelgeist: could not make a link. See Output > Doppelgeist.');
    })),
  );

  // On opening: this copy is remembered for its repository, and a link waiting for it is opened.
  (async () => {
    const api = await gitApi();
    const here = await openFolders(api);
    let clones = context.globalState.get('doppel.clones', {});
    for (const h of here) if (fs.existsSync(path.join(h.folder, '.doppel'))) clones = remember(clones, h.folder, h.remotes);
    await context.globalState.update('doppel.clones', clones);
    const pending = readPending();
    if (pending && pending.expires < Date.now()) dropPending();
    else if (pendingIsHere(pending, here)) {
      dropPending();
      const target = here.find((h) => (pending.folder && samePath(h.folder, pending.folder)) || (h.remotes || []).some((u) => normaliseRepo(u) === normaliseRepo(pending.link.repo)));
      if (!fs.existsSync(path.join(target.folder, '.doppel'))) await context.globalState.update('doppel.clones', remember(clones, target.folder, target.remotes));
      await openInCopy(pending.link, target.folder, api);
    }
  })().catch((err) => say(`link: on opening: ${err && err.stack ? err.stack : err}`));
}

module.exports = {
  parseLink, buildLink, normaliseRepo, safeFile, browserUrl, remotesFromGitConfig, chooseClone, remember,
  pendingIsHere, findBlock, findInCopy, ownerOfFile, reqAt, headFromFiles, loadCore, copyIO, HOW_SAYS, register,
};
