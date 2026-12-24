/**
 * The ghosts page's side of the server: every tool on this computer with its ghost, what a person changed
 * about a ghost, and bringing a session to the front. What a person changed is theirs and not the project's,
 * so it is kept in their home folder: ~/.doppelgeist/ghosts.json.
 */
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pictureOf } from './backlog.mjs';
import { board, boardAct, withProjects } from './board.mjs';
import { chatOf, decide, isChat, leave, picturesOf, say, setMode, stop, withChats, yieldTo } from './chat.mjs';
import { inside, outputsOf, viewFile } from './outputs.mjs';
import { projectUrl } from './projects.mjs';
import { folderKey, readFeed, readSessions, runningSessions, toolsFrom } from './sessions.mjs';

const KINDS = ['lantern', 'scholar', 'rider', 'tinker', 'gardener'];
/** Fifteen looks: every kind in its first colour, then the second, then the third. */
export const LOOKS = ['', '-b', '-c'].flatMap((c) => KINDS.map((k) => k + c));
const FILE = () => join(homedir(), '.doppelgeist', 'ghosts.json'), plain = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});

export function readSettings(file = FILE()) { try { const s = plain(JSON.parse(readFileSync(file, 'utf8'))); return { tools: plain(s.tools), seen: plain(s.seen) }; } catch { return { tools: {}, seen: {} }; } }
function save(s, file) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(`${file}.new`, `${JSON.stringify(s, null, 2)}\n`); renameSync(`${file}.new`, file); }

/** Every tool with its ghost. A new folder gets the first look nobody has, and keeps it. */
export function ghosts({ file = FILE(), root = '', ...where } = {}) {
  yieldTo(runningSessions(where)); const s = readSettings(file), tools = toolsFrom(withChats(readSessions({ ...where, seen: s.seen }))), used = new Set(Object.values(s.tools).map((t) => t?.look)); let fresh = false;
  const out = tools.map((t) => {
    let mine = plain(s.tools[t.key]);
    if (!LOOKS.includes(mine.look)) { const look = LOOKS.find((l) => !used.has(l)) ?? LOOKS[Object.keys(s.tools).length % LOOKS.length]; used.add(look); mine = s.tools[t.key] = { ...mine, look }; fresh = true; }
    return { ...t, name: typeof mine.name === 'string' && mine.name ? mine.name : t.name, look: mine.look, hidden: mine.hidden === true, here: !!root && folderKey(root) === t.key };
  });
  if (fresh) try { save(s, file); } catch { /* a home that cannot be written: looks are given out again next time */ }
  return out;
}

/** Changes one ghost: its name, look, or whether it is on the track. Returns why not, or null. */
export function changeGhost(body, { file = FILE(), tools } = {}) {
  const b = plain(body), t = tools.find((x) => x.key === b.key); if (!t) return 'That folder has no sessions any more.';
  const s = readSettings(file), mine = { ...plain(s.tools[t.key]) };
  if (typeof b.name === 'string') { const n = b.name.trim().slice(0, 60); if (n) mine.name = n; else delete mine.name; }
  if (b.look !== undefined) { if (!LOOKS.includes(b.look)) return 'There is no such ghost.'; mine.look = b.look; }
  if (typeof b.hidden === 'boolean') mine.hidden = b.hidden;
  s.tools[t.key] = mine; save(s, file); return null;
}
/**
 * Keeps pictures for a session that is open in VS Code: only text can be pasted there together with them, so the
 * message names these files. They are the person's, not the project's, and go after a week.
 */
export function savePictures(pictures, { dir = join(homedir(), '.doppelgeist', 'pictures'), now = Date.now() } = {}) {
  const l = picturesOf(pictures); if (!l?.length) return { hint: 'A picture could not be sent. Up to four fit, as PNG, JPEG or WebP.' };
  mkdirSync(dir, { recursive: true }); for (const f of readdirSync(dir)) if (/^picture-[\w-]+\.(png|jpeg|webp)$/.test(f)) try { if (now - statSync(join(dir, f)).mtimeMs > 7 * 864e5) rmSync(join(dir, f)); } catch { /* in use: next time */ }
  return { files: l.map((p) => { const f = join(dir, `picture-${randomUUID()}.${p.type.slice(6)}`); writeFileSync(f, Buffer.from(p.data, 'base64')); return f; }) };
}
/** A finished session you have seen no longer asks for you, until it does something new. */
export function restSession(id, { file = FILE(), tools } = {}) {
  const x = tools.flatMap((t) => t.sessions).find((y) => y.id === id); if (!x) return 'That session is gone.';
  const s = readSettings(file), known = new Set(tools.flatMap((t) => t.sessions.map((y) => y.id)));
  s.seen = Object.fromEntries(Object.entries({ ...s.seen, [id]: x.since }).filter(([k]) => known.has(k))); save(s, file); return null;
}

/** VS Code's own program, never its .cmd: starting that needs a shell, and a folder's name would be read by it. */
export function findCode({ platform = process.platform, env = process.env, exists = existsSync, where = (n) => execFileSync('where.exe', [n], { encoding: 'utf8', windowsHide: true }) } = {}) {
  if (platform !== 'win32') return platform === 'darwin' ? ['/usr/local/bin/code', '/opt/homebrew/bin/code', '/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code'].find((p) => exists(p)) ?? 'code' : 'code';
  const tries = [env.LOCALAPPDATA && join(env.LOCALAPPDATA, 'Programs', 'Microsoft VS Code', 'Code.exe'), env.ProgramFiles && join(env.ProgramFiles, 'Microsoft VS Code', 'Code.exe')].filter(Boolean);
  try { for (const l of where('code').split(/\r?\n/)) if (l.trim()) tries.push(join(dirname(dirname(l.trim())), 'Code.exe')); } catch { /* not on the path */ }
  return tries.find((p) => exists(p)) ?? null;
}
/**
 * Brings the folder's window to the front, then opens the session in it: Claude Code opens a session in the window
 * that is in front. VS Code alone may not come forward (Windows only lets the program in front do that), so the
 * extension's `show` does it, once the window is there.
 */
export async function jumpTo(id, { tools, code = findCode(), run = start, wait = 1500, show = null } = {}) {
  const t = tools.find((x) => x.sessions.some((y) => y.id === id)), s = t?.sessions.find((y) => y.id === id); if (!t || !/^[\w-]{8,64}$/.test(id)) return 'That session is gone.';
  if (s.live && !s.chat && /^sdk/.test(s.app ?? '')) return 'Another program runs this session, such as Doppelgeist in another window. Continue it there.';
  if (!code) return `VS Code was not found. Open ${t.folder} yourself.`; if (!existsSync(t.folder)) return `${t.folder} is gone.`;
  try { await run(code, [t.folder]); await Promise.all([new Promise((r) => setTimeout(r, wait)), show?.(t.folder)]); if (s.live && s.app === 'cli') return null; /* It runs in a terminal there: a second copy in a tab would mix up its history */ await run(code, ['--open-url', '--', `vscode://anthropic.claude-code/open?session=${encodeURIComponent(id)}`]); return null; } catch (e) { return `VS Code did not start: ${e.message}`; }
}
function start(exe, args) {
  const env = { ...process.env }; for (const k of Object.keys(env)) if (/^(ELECTRON_|VSCODE_)/.test(k)) delete env[k]; // Inside the extension these turn Code.exe into plain Node
  return new Promise((ok, no) => { const p = spawn(exe, args, { env, detached: true, stdio: 'ignore' }); p.once('error', no); p.once('spawn', () => { p.unref(); ok(); }); });
}

const browse = (url, { run = start, platform = process.platform } = {}) => run(...(platform === 'win32' ? ['rundll32.exe', ['url.dll,FileProtocolHandler', url]] : [platform === 'darwin' ? 'open' : 'xdg-open', [url]]));
/** Opens a mockup in the person's browser. As a file address, so no shell reads its name. */
export async function openOutput({ id, file }, { tools, run = start, platform = process.platform, ...options }) {
  const t = tools.find((x) => x.sessions.some((y) => y.id === id)), f = t && outputsOf(id, t.folder, options).some((o) => o.file === file) && inside(t.folder, file); if (!f) return 'That file is gone.';
  try { await browse(pathToFileURL(f.full).href, { run, platform }); return null; } catch (e) { return `It could not be opened: ${e.message}`; }
}

/**
 * Only this computer's own page may ask: transcripts are private, and a site could point its own name here. A mockup in
 * its sandbox has the origin "null": it may load the files it is made of, which no page can read back, and nothing else.
 */
const ours = (req, part) => { const host = String(req.headers.host ?? ''), o = req.headers.origin; return /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host) && (!o || o === `http://${host}` || (part && o === 'null')); };
/** Answers /api/ghosts…; false when the request is not for it. */
export async function ghostsApi(req, { root, readBody, send, res, options = {} }) {
  const path = (req.url ?? '').split('?')[0]; if (path !== '/api/ghosts' && !path.startsWith('/api/ghosts/')) return false;
  const view = /^\/api\/ghosts\/view\/([\w-]{1,64})\/(.+)$/.exec(path);
  if (!ours(req, view && req.method === 'GET')) { send(403, { ok: false, hint: 'Only Doppelgeist’s own page can do this.' }); return true; }
  const tools = ghosts({ ...options, root }); if (path === '/api/ghosts' && req.method === 'GET') { send(200, { ok: true, tools: withProjects(tools, options.backlog), looks: LOOKS }); return true; }
  if (view && req.method === 'GET') { // A mockup in the window
    const t = tools.find((x) => x.sessions.some((y) => y.id === view[1])); let v = null; try { v = t && viewFile(view[1], t.folder, decodeURIComponent(view[2]), options); } catch { /* not readable */ }
    if (v) { res.writeHead(200, v.headers); res.end(v.body); } else send(404, { ok: false, hint: 'That file is gone.' }); return true;
  }
  if (path === '/api/ghosts/backlog' && req.method === 'GET') { send(200, { ok: true, ...board({ tools, settings: readSettings(options.file), looks: LOOKS, ...options.backlog }) }); return true; }
  const shot = /^\/api\/ghosts\/backlog\/picture\/([\w.-]{1,60})$/.exec(path);
  if (shot && req.method === 'GET') { const p = pictureOf(shot[1], options.backlog?.dir); if (p) { res.writeHead(200, { 'Content-Type': p.type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=86400' }); res.end(p.body); } else send(404, { ok: false }); return true; }
  if (path === '/api/ghosts/watch' && req.method === 'GET') { // At most three, and only sessions the page knows
    const known = new Set(tools.flatMap((t) => t.sessions.map((s) => s.id))), ids = (new URL(req.url, 'http://x').searchParams.get('ids') ?? '').split(',').filter((id) => known.has(id)).slice(0, 3);
    send(200, { ok: true, tools, feeds: Object.fromEntries(ids.map((id) => [id, readFeed(id, options)])), chats: Object.fromEntries(ids.map((id) => [id, chatOf(id)])), outputs: Object.fromEntries(ids.map((id) => [id, outputsOf(id, tools.find((t) => t.sessions.some((s) => s.id === id)).folder, options)])) }); return true;
  }
  if (req.method !== 'POST') { send(405, { ok: false }); return true; }
  let body = {}; try { body = plain(JSON.parse((await readBody(req, 25e6)) || '{}')); } catch { send(400, { ok: false, hint: 'That request was not readable.' }); return true; }
  if (path === '/api/ghosts/pictures') { let r; try { r = savePictures(body.pictures, options.pictures); } catch (e) { r = { hint: `The picture could not be saved: ${e.message}` }; } send(200, { ok: !r.hint, ...r }); return true; }
  if (path === '/api/ghosts/say') { // To a session, or a new one in a tool's folder
    const t = tools.find((x) => (body.id ? x.sessions.some((y) => y.id === body.id) : x.key === body.key)), s = t?.sessions.find((y) => y.id === body.id);
    const r = !t ? { hint: 'That session is gone.' } : say({ id: s?.id, folder: t.folder, live: s?.live, text: body.text, pictures: body.pictures, mode: body.mode }, options); send(200, r.hint ? { ok: false, hint: r.hint } : { ok: true, id: r.id }); return true;
  }
  if (path.startsWith('/api/ghosts/backlog/')) {
    let r; try { r = await boardAct(path.slice(20), body, { tools, claude: options.claude, ...options.backlog }); } catch (e) { r = { hint: `That did not work: ${e.message}` }; }
    if (r) send(200, r.hint ? { ok: false, hint: r.hint } : { ok: true, id: r.id, text: r.text }); else send(404, { ok: false }); return true;
  }
  if (path === '/api/ghosts/project') { // A tool's own architecture page. An editor panel shows one address only, so there it opens in the browser
    const all = board({ tools, settings: readSettings(options.file), looks: LOOKS, ...options.backlog }).tools, t = all.find((x) => x.key === body.key); let url = '', hint = t ? '' : 'That tool is gone.';
    if (t) try { url = await projectUrl(t.folder, { root }); if (body.browser === true && url !== './') { await browse(url, options); url = ''; } } catch (e) { hint = `Its page could not be opened: ${e.message}`; } send(200, hint ? { ok: false, hint } : { ok: true, url }); return true;
  }
  const o = { ...options, tools }, act = {
    '/api/ghosts/open': () => openOutput({ id: String(body.id ?? ''), file: String(body.file ?? '') }, o), '/api/ghosts/decide': () => decide(body), '/api/ghosts/mode': () => setMode(String(body.id ?? ''), body.mode), '/api/ghosts/stop': () => stop(String(body.id ?? '')), '/api/ghosts/change': () => changeGhost(body, o), '/api/ghosts/rest': () => restSession(String(body.id ?? ''), o), '/api/ghosts/jump': async () => { const id = String(body.id ?? ''); return (isChat(id) ? await leave(id) : null) ?? jumpTo(id, o); } }[path];
  if (!act) { send(404, { ok: false }); return true; } let hint; try { hint = await act(); } catch (e) { hint = `That could not be saved: ${e.message}`; }
  send(200, hint ? { ok: false, hint } : { ok: true, tools: !/(change|rest)$/.test(path) ? undefined : withProjects(ghosts({ ...options, root }), options.backlog) }); return true;
}
