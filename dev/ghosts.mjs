/**
 * The ghosts page's side of the server: every tool on this computer with its ghost, what a person changed
 * about a ghost, and bringing a session to the front. What a person changed is theirs and not the project's,
 * so it is kept in their home folder: ~/.doppelgeist/ghosts.json.
 */
import { onPath } from '../bin/system-program.mjs';
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { designIds, keepDesign } from './ask-claude.mjs';
import { findFiles } from './files.mjs';
import { colorsOf, colorsStamp } from './colors.mjs';
import { removeTalk, sayToTalk, startTalk, stopTalk, talksOf } from './talk.mjs';
import { keyOf, pictureOf } from './backlog.mjs';
import { board, boardAct, withProjects } from './board.mjs';
import { commandsOf, usageOf } from './skills.mjs';
import { chatOf, decide, findClaude, isChat, leave, picturesOf, say, setMode, stop, withChats, withWaiting, yieldTo } from './chat.mjs';
import { countWork, earnWisdom, LED, orderQuest, readHunt, saveGame, sellGear, worthOf } from './hunt.mjs';
import { askFolder, firstOf, makeFolder, newIn, pickFolder, placeForNew, startFirst } from './first.mjs';
import { answer, answerOf, linesFor, reviewOf, runTests, saidAfter } from './review.mjs';
import { keepRule } from './rules.mjs';
import { renameSession, withNames } from './names.mjs';
import { takeOver } from './takeover.mjs';
import { notePicture, notesAct } from './notes.mjs';
import { pinsAct } from './pins.mjs';
import { setUpFor } from '../bin/which-ai.mjs';
import { inside, linked, outputsOf, viewFile } from './outputs.mjs';
import { mapOf, projectUrl } from './projects.mjs';
import { reqAct, reqPage } from './req-page.mjs';
import { folderKey, readFeed, readSessions, runningSessions, toolsFrom } from './sessions.mjs';
import { readStats } from './stats.mjs';

const KINDS = ['lantern', 'scholar', 'rider', 'tinker', 'gardener'];
/** Fifteen looks: every kind in its first colour, then the second, then the third. */
export const LOOKS = ['', '-b', '-c'].flatMap((c) => KINDS.map((k) => k + c));
const FILE = () => join(homedir(), '.doppelgeist', 'ghosts.json'), plain = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});

export function readSettings(file = FILE()) { try { const s = plain(JSON.parse(readFileSync(file, 'utf8'))); return { tools: plain(s.tools), seen: plain(s.seen) }; } catch { return { tools: {}, seen: {} }; } }
function save(s, file) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(`${file}.new`, `${JSON.stringify(s, null, 2)}\n`); renameSync(`${file}.new`, file); }

/** Where the person was last, so that the next start opens there: which page, which tool on it, and the chats that were open. */
const PAGES = { ghosts: 'ghosts.html', camp: 'camp.html', board: 'backlog.html', talk: 'watch.html', reqs: 'requirements.html', arch: 'architecture.html', stats: 'stats.html' }, LAST = (file = FILE()) => join(dirname(file), 'last.json');
export function keepPlace(b, { file, root = '' } = {}) {
  if (!Object.hasOwn(PAGES, String(b.page))) return 'That page is not known.';
  save({ page: b.page, tool: b.here === true ? keyOf(root) : String(b.tool ?? '').slice(0, 1000), ids: (Array.isArray(b.ids) ? b.ids : []).filter((x) => typeof x === 'string' && /^[\w-]{1,64}$/.test(x)).slice(0, 12) }, LAST(file)); return null;
}
/** The address to start at. A tool or a chat that is gone is left out; with nothing kept it is all ghosts. */
export function startPlace({ file, root = '', tools = [] } = {}) {
  let p = {}; try { p = plain(JSON.parse(readFileSync(LAST(file), 'utf8'))); } catch { /* the first start */ }
  const page = Object.hasOwn(PAGES, String(p.page)) ? p.page : 'ghosts', ids = (Array.isArray(p.ids) ? p.ids : []).filter((id) => tools.some((t) => t.sessions.some((s) => s.id === id)));
  if (page === 'arch' && p.tool && root && p.tool === keyOf(root)) return '/architecture.html?here';
  if (['arch', 'board', 'reqs'].includes(page) && tools.some((t) => t.key === p.tool)) return `/${PAGES[page]}?tool=${encodeURIComponent(p.tool)}`;
  return `/${PAGES[page]}${page === 'talk' && ids.length ? `?ids=${ids.join(',')}` : ''}`;
}

/** Whether something was said in one of its sessions after that time. A session that is only closed also touches its file. */
const workedSince = (t, at) => t.sessions.some((x) => (x.last || x.since) > at);
/**
 * Every tool with its ghost. A new folder gets the first look nobody has, and keeps it. A project the person added is there
 * without a session too. A retired one is left out, unless `every` asks for it, and comes back when there is new work in it.
 */
export function ghosts({ file = FILE(), root = '', names, every = false, ...where } = {}) {
  yieldTo(runningSessions(where)); const s = readSettings(file), tools = toolsFrom(withNames(withChats(readSessions({ ...where, seen: s.seen })), names)), used = new Set(Object.values(s.tools).map((t) => t?.look)); let fresh = false;
  for (const [key, m] of Object.entries(s.tools)) if (typeof m?.added === 'string' && !tools.some((t) => t.key === key)) tools.push({ key, folder: m.added, name: basename(m.added.replace(/\\/g, '/')) || m.added, sessions: [], needs: 0, state: 'rest' });
  tools.sort((a, b) => a.name.localeCompare(b.name) || a.key.localeCompare(b.key));
  const out = tools.map((t) => {
    let mine = plain(s.tools[t.key]);
    if (!LOOKS.includes(mine.look)) { const look = LOOKS.find((l) => !used.has(l)) ?? LOOKS[Object.keys(s.tools).length % LOOKS.length]; used.add(look); mine = s.tools[t.key] = { ...mine, look }; fresh = true; }
    if (mine.retired && workedSince(t, mine.retired)) { mine = s.tools[t.key] = { ...mine }; delete mine.retired; fresh = true; }
    return { ...t, ...(mine.retired ? { retired: true } : {}), name: typeof mine.name === 'string' && mine.name ? mine.name : t.name, look: mine.look, hidden: mine.hidden === true, here: !!root && folderKey(root) === t.key };
  });
  if (fresh) try { save(s, file); } catch { /* a home that cannot be written: looks are given out again next time */ }
  return every ? out : out.filter((t) => !t.retired);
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
/** Gives a folder its ghost, whether or not it has a session. One that was hidden or retired comes back. Returns { key, name } or { hint }. */
export function addProject(folder, { file = FILE(), tools } = {}) {
  const key = folderKey(folder), s = readSettings(file), there = tools.find((t) => t.key === key), mine = { ...plain(s.tools[key]), added: folder };
  if (there && !there.hidden) return { hint: `${there.name} is there already.` };
  delete mine.hidden; delete mine.retired; s.tools[key] = mine; save(s, file); return { key, name: mine.name || basename(folder) };
}
/** Takes a ghost off for good: a place in the Trophy Hall, and its gear for gold. The project itself is not touched. Returns why not, or null. */
export function retire(key, { file = FILE(), tools, hunt, now = Date.now() } = {}) {
  const t = tools.find((x) => x.key === key); if (!t) return 'That ghost is gone.'; if (t.sessions.some((x) => x.state !== 'needs' && x.state !== 'rest')) return `${t.name} is still working. Retire it when its session is done.`;
  const s = readSettings(file), was = s.tools[key], mine = { ...plain(was), retired: now }; delete mine.added; delete mine.hidden; s.tools[key] = mine; save(s, file);
  const hint = sellGear({ key, name: t.name, look: t.look }, { ...hunt, now }); if (hint) { s.tools[key] = was; save(s, file); } return hint;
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
export function findCode({ platform = process.platform, env = process.env, exists = existsSync, where = (n) => onPath(n, { exts: ['.cmd'] }) } = {}) {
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
/** The editor Doppelgeist runs inside, when it is one that opens a folder by itself; else VS Code. */
const ideProgram = () => (/^(code( - insiders)?|kiro|cursor)(\.exe)?$/i.test(basename(process.execPath)) ? process.execPath : findCode());
/** Starts the IDE on a project whose page has none behind it, at a file and line. False when no IDE is found. */
export async function openInIde(folder, file, line, { code = ideProgram(), run = start, show = null } = {}) {
  if (!code) return false;
  await run(code, [folder, ...(file ? ['--goto', line ? `${file}:${line}` : file] : [])]);
  void Promise.resolve(show?.(folder)).catch(() => {}); // Over the page, once its window is there
  return true;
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
/** Opens a file that a chat links, in VS Code: only one of the session's own project, and only to read or edit it. */
export async function openLinked({ id, path }, { tools, code = findCode(), run = start }) {
  const t = tools.find((x) => x.sessions.some((y) => y.id === id)), f = t && linked(t.folder, path); if (!f) return 'That file is not in this project, or not there any more.'; if (!code) return `VS Code was not found. Open ${f.file} yourself.`;
  try { await run(code, [t.folder, '--goto', f.line ? `${f.file}:${f.line}` : f.file]); return null; } catch (e) { return `VS Code did not start: ${e.message}`; }
}
/** Opens a web address in the person's browser, for a page that may not open windows itself. */
export async function openWeb({ url }, { run = start, platform = process.platform } = {}) {
  let u; try { u = new URL(String(url)); } catch { /* no address */ } if (!u || !/^https?:$/.test(u.protocol)) return 'That is no web address.'; try { await browse(u.href, { run, platform }); return null; } catch (e) { return `It could not be opened: ${e.message}`; }
}

/**
 * Only this computer's own page may ask: transcripts are private, and a site could point its own name here. A mockup in
 * its sandbox has the origin "null": it may load the files it is made of, which no page can read back, and nothing else.
 */
export const ours = (req, part) => { const host = String(req.headers.host ?? ''), o = req.headers.origin; return /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host) && (!o || o === `http://${host}` || (part && o === 'null')); };
const REVIEWS = (o) => join(dirname(o.file ?? FILE()), 'reviews.json');
/** Answers /api/ghosts…; false when the request is not for it. */
export async function ghostsApi(req, { root, readBody, send, res, options = {} }) {
  const path = (req.url ?? '').split('?')[0]; if (path !== '/api/ghosts' && !path.startsWith('/api/ghosts/')) return false;
  const view = /^\/api\/ghosts\/view\/([\w-]{1,64})\/(.+)$/.exec(path);
  if (!ours(req, view && req.method === 'GET')) { send(403, { ok: false, hint: 'Only Doppelgeist’s own page can do this.' }); return true; }
  const every = ghosts({ ...options, root, every: true }), tools = every.filter((t) => !t.retired); if (path === '/api/ghosts' && req.method === 'GET') { send(200, { ok: true, tools: withProjects(tools, options.backlog), looks: LOOKS }); return true; }
  if (path === '/api/ghosts/start' && req.method === 'GET') { res.writeHead(302, { Location: startPlace({ file: options.file, root, tools }), 'Cache-Control': 'no-store' }); res.end(); return true; }
  if (view && req.method === 'GET') { // A mockup in the window
    const t = tools.find((x) => x.sessions.some((y) => y.id === view[1])); let v = null; try { v = t && viewFile(view[1], t.folder, decodeURIComponent(view[2]), options); } catch { /* not readable */ }
    if (v) { res.writeHead(200, v.headers); res.end(v.body); } else send(404, { ok: false, hint: 'That file is gone.' }); return true;
  }
  if (path === '/api/ghosts/stats' && req.method === 'GET') { // What you asked; a request of a session the chat knows can be opened there
    const known = new Set(tools.flatMap((t) => t.sessions.map((s) => s.id)));
    send(200, { ok: true, asks: (await readStats({ home: options.home })).map((a) => ({ ...a, open: known.has(a.id) })) }); return true;
  }
  if (path === '/api/ghosts/hunt' && req.method === 'GET') { const q = new URL(req.url, 'http://x').searchParams; send(200, { ok: true, ...countWork({ tools: every, home: options.home, me: (q.get('me') ?? '').slice(0, 40), rank: Number(q.get('rank')) || 0, after: q.has('after') ? Number(q.get('after')) || 0 : undefined, ...options.hunt }) }); return true; }
  if (path === '/api/ghosts/first' && req.method === 'GET') { const id = new URL(req.url, 'http://x').searchParams.get('id'); send(200, { ok: true, ...firstOf({ ...options, root }), note: id ? chatOf(id).note : '' }); return true; }
  if (path === '/api/ghosts/maps' && req.method === 'GET') { // Every map, for the page of all of them; this project's too when it has no ghost
    const l = tools.filter((t) => !t.hidden).map((t) => ({ key: t.key, name: t.name, folder: t.folder })); if (!tools.some((t) => keyOf(t.folder) === keyOf(root))) l.push({ key: keyOf(root), name: basename(root), folder: root, own: true });
    send(200, { ok: true, maps: l.flatMap(({ folder, ...t }) => { const m = mapOf(folder); return m ? [{ ...t, ...m }] : []; }) }); return true;
  }
  if (path === '/api/ghosts/backlog' && req.method === 'GET') { send(200, { ok: true, ...board({ tools, settings: readSettings(options.file), looks: LOOKS, ...options.backlog }), quests: readHunt(options.hunt?.file).game.quests ?? {} }); return true; }
  if (path === '/api/ghosts/reqs' && req.method === 'GET') { send(200, { ok: true, tools: withProjects(tools, options.backlog), ...reqPage(new URL(req.url, 'http://x').searchParams.get('tool') ?? '', { tools, dir: options.backlog?.reqs, backlog: options.backlog?.dir }) }); return true; }
  const drawn = /^\/api\/ghosts\/notes\/picture\/([\w.]{1,40})$/.exec(path);
  if (drawn && req.method === 'GET') { const p = notePicture(drawn[1], options.notes); if (p) { res.writeHead(200, { 'Content-Type': p.type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=86400' }); res.end(p.body); } else send(404, { ok: false }); return true; }
  const shot = /^\/api\/ghosts\/backlog\/picture\/([\w.-]{1,60})$/.exec(path);
  if (shot && req.method === 'GET') { const p = pictureOf(shot[1], options.backlog?.dir); if (p) { res.writeHead(200, { 'Content-Type': p.type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=86400' }); res.end(p.body); } else send(404, { ok: false }); return true; }
  if (path === '/api/ghosts/design' && req.method === 'GET') { // The chat beside this project's map: with the session that drew it, or else a new one
    const known = new Set(tools.flatMap((t) => t.sessions.map((s) => s.id))), id = designIds(root, { file: options.design, backlog: options.backlog?.dir }).find((x) => known.has(x)) ?? '';
    send(200, { ok: true, key: folderKey(root), id, claude: setUpFor(root).claude }); return true;
  }
  if (path === '/api/ghosts/camp' && req.method === 'GET') { // The ghosts round the fire, what they wear in the game, and their talks
    const gear = readHunt(options.hunt?.file).game.gear ?? {}, wear = Object.fromEntries(tools.map((t) => { const { cls, arm, w, h, a } = gear[t.key] ?? {}; return [t.key, { cls, arm, w, h, a }]; }));
    send(200, { ok: true, tools, wear, talks: talksOf({ file: options.talks }), village: !!readHunt(options.hunt?.file).game.village, claude: !!(options.claude ?? findClaude()) }); return true;
  }
  if (path === '/api/ghosts/watch' && req.method === 'GET') { // At most three, and only sessions the page knows
    const known = new Map(tools.flatMap((t) => t.sessions.map((s) => [s.id, [t, s]]))), ids = (new URL(req.url, 'http://x').searchParams.get('ids') ?? '').split(',').filter((id) => known.has(id)).slice(0, 3);
    // A card only for one that has finished its turn; one you answered keeps its line
    const review = (id) => { const [t, s] = known.get(id); const r = s.question || !['needs', 'rest'].includes(s.state) ? null : reviewOf(s, t.folder, { home: options.home, file: REVIEWS(options), others: t.sessions.filter((x) => x.id !== id && Date.now() - (x.last || x.since) < 864e5) }); return r && (s.state === 'needs' || r.done || Date.now() - (s.last || s.since) < 288e5) ? r : null; /* A ghost shows its result for eight hours, opened or closed */ };
    send(200, { ok: true, tools, colors: Object.fromEntries(ids.map((id) => [id, colorsStamp(known.get(id)[0].folder)])), reviews: Object.fromEntries(ids.map((id) => [id, review(id)])), feeds: Object.fromEntries(ids.map((id) => [id, withWaiting(id, readFeed(id, options))])), chats: Object.fromEntries(ids.map((id) => [id, chatOf(id)])), outputs: Object.fromEntries(ids.map((id) => [id, outputsOf(id, tools.find((t) => t.sessions.some((s) => s.id === id)).folder, options)])) }); return true;
  }
  if (req.method !== 'POST') { send(405, { ok: false }); return true; }
  let body = {}; try { body = plain(JSON.parse((await readBody(req, 25e6)) || '{}')); } catch { send(400, { ok: false, hint: 'That request was not readable.' }); return true; }
  if (path === '/api/ghosts/hunt/quest') { const key = String(body.key ?? ''), hint = board({ tools, settings: readSettings(options.file), looks: LOOKS, ...options.backlog }).tools.some((t) => t.key === key) ? orderQuest(key, body.quest, options.hunt) : 'That tool is not on the page any more.'; send(200, hint ? { ok: false, hint } : { ok: true }); return true; }
  if (path === '/api/ghosts/hunt') { let hint; try { hint = saveGame(body.game, { me: String(body.me ?? '').slice(0, 40), force: body.force === true, ...options.hunt }); } catch (e) { hint = `The game could not be saved: ${e.message}`; } send(200, hint ? { ok: false, led: hint === LED, hint } : { ok: true }); return true; }
  if (path === '/api/ghosts/first/pick' || path === '/api/ghosts/first/start') { const r = path.endsWith('pick') ? await pickFolder(options.first) : startFirst(body, { ...options, root }); send(200, { ok: !r.hint, ...r }); return true; }
  if (path === '/api/ghosts/add/where') { // Where new projects go, or another place for them
    const at = () => placeForNew({ tools, root, ...options.first }); if (body.change === true) { const r = await askFolder({ ...options.first, any: true, start: at(), title: 'Choose where new projects go' }); if (r.hint) { send(200, { ok: false, ...r }); return true; } if (r.folder) newIn(r.folder); }
    send(200, { ok: true, where: at() }); return true;
  }
  if (path === '/api/ghosts/add') { const at = placeForNew({ tools, root, ...options.first }); let r = body.name === undefined ? await askFolder({ ...options.first, start: at }) : makeFolder(body.name, at); if (r.folder) try { r = addProject(r.folder, { ...options, tools: ghosts({ ...options, root }) }); } catch (e) { r = { hint: `That could not be saved: ${e.message}` }; } send(200, { ok: !r.hint, ...r }); return true; }
  if (path === '/api/ghosts/worth') { send(200, { ok: true, ...worthOf(String(body.key ?? ''), options.hunt) }); return true; }
  if (path === '/api/ghosts/pictures') { let r; try { r = savePictures(body.pictures, options.pictures); } catch (e) { r = { hint: `The picture could not be saved: ${e.message}` }; } send(200, { ok: !r.hint, ...r }); return true; }
  if (path === '/api/ghosts/review') { // Whether the result of a session works for you, the lines it changed, or a test of them
    const id = String(body.id ?? ''), t = tools.find((x) => x.sessions.some((y) => y.id === id)); if (!t) { send(200, { ok: false, hint: 'That session is gone.' }); return true; }
    if (body.what === 'lines') { let l = null; try { l = linesFor(id, t.folder, String(body.file ?? ''), options); } catch { /* not readable */ } send(200, { ok: !!l, ...l }); return true; }
    if (body.what === 'test') { const hint = runTests(t.folder, options.tests); send(200, hint ? { ok: false, hint } : { ok: true }); return true; }
    if (!['ok', 'wrong', 'keep', 'skip'].includes(body.what)) { send(404, { ok: false }); return true; }
    const s = t.sessions.find((y) => y.id === id), file = REVIEWS(options), r = reviewOf(s, t.folder, { home: options.home, file }), was = answerOf(id, file), earn = (what, work) => earnWisdom({ key: t.key, what, text: s.title, work }, options.hunt); let hint = null;
    try {
      if (r?.end !== body.end) hint = 'It has gone on since then. Look once more.';
      else if (body.what === 'keep' || body.what === 'skip') { if (r.rule?.is !== 'ask') hint = 'That was answered already.'; else if (body.what === 'keep') hint = keepRule(t.folder, body.text); if (!hint) { answer(id, r.end, 'ok', file, { words: r.rule.text, rule: body.what === 'keep' ? 'kept' : 'done' }); if (body.what === 'keep') earn('rule'); } }
      else if (body.what === 'wrong') answer(id, r.end, 'wrong', file); // What is wrong comes with your next message
      else if (r.done !== 'ok') { const words = r.again ? saidAfter(id, was.end, { home: options.home }) : ''; answer(id, r.end, 'ok', file, words ? { words, rule: 'ask' } : {}); earn(words ? 'fixed' : 'works', { id, title: s.title }); hint = restSession(id, { ...options, tools }); }
    } catch (e) { hint = `That could not be saved: ${e.message}`; }
    send(200, hint ? { ok: false, hint } : { ok: true }); return true;
  }
  if (path === '/api/ghosts/commands') { // The skills a session can use, or a new one in a tool's folder
    const t = tools.find((x) => (body.id ? x.sessions.some((y) => y.id === body.id) : x.key === body.key)) ?? (!body.id && body.key === folderKey(root) ? { folder: root } : undefined), r = t ? await commandsOf(t.folder, options.claude ? { claude: options.claude } : {}) : { hint: 'That session is gone.' }; send(200, { ok: !r.hint, ...r }); return true;
  }
  if (path === '/api/ghosts/files') { // Names for “@” in a message box, from the folder of that session or tool
    const t = tools.find((x) => (body.id ? x.sessions.some((y) => y.id === body.id) : x.key === body.key)) ?? (!body.id && body.key === folderKey(root) ? { folder: root } : undefined), r = t ? await findFiles(t.folder, body.q) : { hint: 'That session is gone.' }; send(200, { ok: !r.hint, ...r }); return true;
  }
  if (path === '/api/ghosts/colors') { // The names that session's project wants coloured
    const t = tools.find((x) => x.sessions.some((y) => y.id === body.id)), r = t ? colorsOf(t.folder) : { hint: 'That session is gone.' }; send(200, { ok: !!t, ...r }); return true;
  }
  if (path === '/api/ghosts/notes') { let r; try { r = notesAct(body, { tools, dir: options.notes }); } catch (e) { r = { hint: `The notes could not be read or saved: ${e.message}` }; } send(200, { ok: !r.hint, ...r }); return true; }
  if (path === '/api/ghosts/pins') { let r; try { r = pinsAct(body, { tools, file: options.pins }); } catch (e) { r = { hint: `The pins could not be read or saved: ${e.message}` }; } send(200, { ok: !r.hint, ...r }); return true; }
  if (path === '/api/ghosts/usage') { const r = await usageOf(options.claude ? { claude: options.claude } : {}); send(200, { ok: !r.hint, ...r }); return true; }
  if (path === '/api/ghosts/talk') { // A talk at the camp: start one, add to it, stop or forget it
    const how = options.claude ? { claude: options.claude } : {}, of = { tools, file: options.talks, how, name: (id, name) => !renameSession({ id, name }, { tools: ghosts({ ...options, root }), names: options.names }) };
    let r; try { r = body.action === 'start' ? startTalk(body, of) : { hint: { say: () => sayToTalk(body, of), stop: () => stopTalk(body), remove: () => removeTalk(body, of) }[body.action]?.() ?? undefined }; } catch (e) { r = { hint: `That did not work: ${e.message}` }; }
    send(200, r.hint ? { ok: false, hint: r.hint } : { ok: true, id: r.id }); return true;
  }
  if (path === '/api/ghosts/say') { // To a session, or a new one in a tool's folder
    const design = body.design === true, t = tools.find((x) => (body.id ? x.sessions.some((y) => y.id === body.id) : x.key === body.key)) ?? (design && !body.id && body.key === folderKey(root) ? { folder: root, sessions: [] } : undefined), s = t?.sessions.find((y) => y.id === body.id);
    const r = !t ? { hint: 'That session is gone.' } : say({ id: s?.id, folder: t.folder, live: s?.live, text: body.text, pictures: body.pictures, mode: body.mode, model: body.model, effort: body.effort, design }, options); if (design && !r.hint) keepDesign(root, r.id, options.design); send(200, r.hint ? { ok: false, hint: r.hint } : { ok: true, id: r.id }); return true;
  }
  if (path.startsWith('/api/ghosts/backlog/')) {
    let r; try { r = await boardAct(path.slice(20), body, { tools, claude: options.claude, ...options.backlog }); } catch (e) { r = { hint: `That did not work: ${e.message}` }; }
    if (r) send(200, r.hint ? { ok: false, hint: r.hint } : { ok: true, id: r.id, text: r.text }); else send(404, { ok: false }); return true;
  }
  if (path.startsWith('/api/ghosts/reqs/')) {
    const openFile = async (folder, file) => { const code = findCode(); if (!code) return `VS Code was not found. Open ${file} yourself.`; await start(code, [folder, '--goto', file]); return null; };
    let r; try { r = await reqAct(path.slice(17), body, { tools, claude: options.claude, dir: options.backlog?.reqs, backlog: options.backlog?.dir, openFile, hunt: options.hunt }); } catch (e) { r = { hint: `That did not work: ${e.message}` }; }
    if (r) send(200, r.hint ? { ok: false, hint: r.hint } : { ok: true, ...r }); else send(404, { ok: false }); return true;
  }
  if (path === '/api/ghosts/project') { // The address of a tool's own architecture page
    const all = board({ tools, settings: readSettings(options.file), looks: LOOKS, ...options.backlog }).tools, t = all.find((x) => x.key === body.key); let url = '', hint = t ? '' : 'That tool is gone.';
    const at = Number(String(req.headers.host ?? '').split(':').pop()); // It is shown in a frame on this page, which is another address to the browser
    if (t) try { url = await projectUrl(t.folder, { root, openIde: (folder, file, line) => openInIde(folder, file, line, { show: options.show }), framedBy: at > 0 ? [`http://127.0.0.1:${at}`, `http://localhost:${at}`] : [] }); } catch (e) { hint = `Its page could not be opened: ${e.message}`; } send(200, hint ? { ok: false, hint } : { ok: true, url }); return true;
  }
  const o = { ...options, tools }, act = {
    '/api/ghosts/file': () => openLinked({ id: String(body.id ?? ''), path: String(body.path ?? '') }, { tools }), '/api/ghosts/link': () => openWeb(body),
    '/api/ghosts/takeover': () => takeOver(String(body.id ?? ''), { tools, home: options.home, names: options.names, ...options.takeover }),
    '/api/ghosts/open': () => openOutput({ id: String(body.id ?? ''), file: String(body.file ?? '') }, o), '/api/ghosts/decide': () => decide(body), '/api/ghosts/mode': () => setMode(String(body.id ?? ''), body.mode, body), '/api/ghosts/stop': () => stop(String(body.id ?? '')), '/api/ghosts/place': () => keepPlace(body, { file: options.file, root }), '/api/ghosts/rename': () => renameSession(body, o), '/api/ghosts/change': () => changeGhost(body, o), '/api/ghosts/retire': () => retire(String(body.key ?? ''), o), '/api/ghosts/rest': () => restSession(String(body.id ?? ''), o), '/api/ghosts/jump': async () => { const id = String(body.id ?? ''); return (isChat(id) ? await leave(id) : null) ?? jumpTo(id, o); } }[path];
  if (!act) { send(404, { ok: false }); return true; } let hint; try { hint = await act(); } catch (e) { hint = `That could not be saved: ${e.message}`; }
  send(200, hint ? { ok: false, hint } : { ok: true, tools: !/(change|rest|rename|retire)$/.test(path) ? undefined : withProjects(ghosts({ ...options, root }), options.backlog) }); return true;
}
