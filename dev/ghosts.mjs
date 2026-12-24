/**
 * The ghosts page's side of the server: every tool on this computer with its ghost, what a person changed
 * about a ghost, and bringing a session to the front. What a person changed is theirs and not the project's,
 * so it is kept in their home folder: ~/.doppelgeist/ghosts.json.
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { folderKey, readFeed, readSessions, toolsFrom } from './sessions.mjs';

const KINDS = ['lantern', 'scholar', 'rider', 'tinker', 'gardener'];
/** Fifteen looks: every kind in its first colour, then the second, then the third. */
export const LOOKS = ['', '-b', '-c'].flatMap((c) => KINDS.map((k) => k + c));
const FILE = () => join(homedir(), '.doppelgeist', 'ghosts.json'), plain = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});

export function readSettings(file = FILE()) { try { const s = plain(JSON.parse(readFileSync(file, 'utf8'))); return { tools: plain(s.tools), seen: plain(s.seen) }; } catch { return { tools: {}, seen: {} }; } }
function save(s, file) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(`${file}.new`, `${JSON.stringify(s, null, 2)}\n`); renameSync(`${file}.new`, file); }

/** Every tool with its ghost. A new folder gets the first look nobody has, and keeps it. */
export function ghosts({ file = FILE(), root = '', ...where } = {}) {
  const s = readSettings(file), tools = toolsFrom(readSessions({ ...where, seen: s.seen })), used = new Set(Object.values(s.tools).map((t) => t?.look)); let fresh = false;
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
  const t = tools.find((x) => x.sessions.some((y) => y.id === id)); if (!t || !/^[\w-]{8,64}$/.test(id)) return 'That session is gone.';
  if (!code) return `VS Code was not found. Open ${t.folder} yourself.`; if (!existsSync(t.folder)) return `${t.folder} is gone.`;
  try { await run(code, [t.folder]); await Promise.all([new Promise((r) => setTimeout(r, wait)), show?.(t.folder)]); await run(code, ['--open-url', '--', `vscode://anthropic.claude-code/open?session=${encodeURIComponent(id)}`]); return null; } catch (e) { return `VS Code did not start: ${e.message}`; }
}
function start(exe, args) {
  const env = { ...process.env }; for (const k of Object.keys(env)) if (/^(ELECTRON_|VSCODE_)/.test(k)) delete env[k]; // Inside the extension these turn Code.exe into plain Node
  return new Promise((ok, no) => { const p = spawn(exe, args, { env, detached: true, stdio: 'ignore' }); p.once('error', no); p.once('spawn', () => { p.unref(); ok(); }); });
}

/** Only this computer's own page may ask: transcripts are private, and a site could point its own name here. */
const ours = (req) => { const host = String(req.headers.host ?? ''), o = req.headers.origin; return /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host) && (!o || o === `http://${host}`); };
/** Answers /api/ghosts…; false when the request is not for it. */
export async function ghostsApi(req, { root, readBody, send, options = {} }) {
  const path = (req.url ?? '').split('?')[0]; if (path !== '/api/ghosts' && !path.startsWith('/api/ghosts/')) return false;
  if (!ours(req)) { send(403, { ok: false, hint: 'Only Doppelgeist’s own page can do this.' }); return true; }
  const tools = ghosts({ ...options, root }); if (path === '/api/ghosts' && req.method === 'GET') { send(200, { ok: true, tools, looks: LOOKS }); return true; }
  if (path === '/api/ghosts/watch' && req.method === 'GET') { // At most three, and only sessions the page knows
    const known = new Set(tools.flatMap((t) => t.sessions.map((s) => s.id))), ids = (new URL(req.url, 'http://x').searchParams.get('ids') ?? '').split(',').filter((id) => known.has(id)).slice(0, 3);
    send(200, { ok: true, tools, feeds: Object.fromEntries(ids.map((id) => [id, readFeed(id, options)])) }); return true;
  }
  if (req.method !== 'POST') { send(405, { ok: false }); return true; }
  let body = {}; try { body = plain(JSON.parse((await readBody(req)) || '{}')); } catch { send(400, { ok: false, hint: 'That request was not readable.' }); return true; }
  const o = { ...options, tools }, act = { '/api/ghosts/change': () => changeGhost(body, o), '/api/ghosts/rest': () => restSession(String(body.id ?? ''), o), '/api/ghosts/jump': () => jumpTo(String(body.id ?? ''), o) }[path];
  if (!act) { send(404, { ok: false }); return true; } let hint; try { hint = await act(); } catch (e) { hint = `That could not be saved: ${e.message}`; }
  send(200, hint ? { ok: false, hint } : { ok: true, tools: path.endsWith('/jump') ? undefined : ghosts({ ...options, root }) }); return true;
}
