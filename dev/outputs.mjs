/**
 * What a session made for you to look at: mockups, pictures, reports and design documents. Found in its transcript, as
 * a link in what it said, as a file it wrote or changed whose path says what it is, or as one it opened for you. Only files inside the tool's own folder count.
 */
import { closeSync, openSync, readdirSync, readFileSync, readSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SHOW = 'html?|png|jpe?g|webp|gif|svg|pdf|md', LOOKS = /mock|design|proto|wirefr|preview|draft|concept|screenshot|report/i, PLANS = /proposal|spec|plan|requirement|architecture/i, FIRST = 32e6, MOST = 40;
const LINK = new RegExp(`\\]\\(<?([^)<>\\n]+?\\.(?:${SHOW}))(?:[?#:][^)<>\\n]*)?>?\\)`, 'gi'), CODE = new RegExp(`\`([^\`\\n]+?\\.(?:${SHOW}))\``, 'gi'), INTO = new RegExp(`(?:>{1,2}|\\btee)\\s*["']?([^\\s"'|;&<>]+\\.(?:${SHOW}))(?=["'\\s;|&]|$)`, 'gi'), ANY = new RegExp(`\\.(?:${SHOW})\\b`, 'i'), SHOWN = new RegExp(`\\.(?:${SHOW})$`, 'i');
const NAMED = new RegExp(`"([^"\\n]+\\.(?:${SHOW}))"|'([^'\\n]+\\.(?:${SHOW}))'|([^\\s"'\`|;&<>()=,]+\\.(?:${SHOW}))(?![\\w.])`, 'gi');
const OPENS = /(?:^|[\n;&|"'(])\s*(?:start(?:\s+"[^"\n]*")?|start-process(?:\s+-filepath)?|invoke-item|ii|explorer(?:\.exe)?|open|xdg-open)\s+(?:"([^"\n]+)"|'([^'\n]+)'|([^\s"'|;&<>]+))/gi;
/**
 * A page or a PDF that an answer points to is there to be looked at: by its folder, or by being asked for in the same
 * sentence ("check `app.html`", "`app.html` in your browser"). A bare `index.html` alone is only talk of a file.
 */
const POINTED = /[\\/][^\\/]*\.(?:html?|pdf)$/i;
const ASKED = /\b(?:open|check|see|view|look at|try|launch|run|load|double[- ]click)\b(?:(?![.!?]\s)[^`]){0,80}`([^`\n\\/]+?\.(?:html?|pdf))`/gi, INBROWSER = /`([^`\n\\/]+?\.(?:html?|pdf))`(?=(?:(?![.!?]\s)[^`\n]){0,40}\bin (?:your|a|the) browser\b)/gi;
/** Whether a path says that its file is there to be looked at. */
const looks = (p) => ANY.test(p) && (LOOKS.test(p) || (/\.md$/i.test(p) && PLANS.test(p))), SHELL = /^(Bash|PowerShell)$/;
const each = (re, s) => [...String(s ?? '').matchAll(re)].map((m) => (m[1] ?? m[2] ?? m[3]).replace(/^\$\{?\w+\}?[\\/]/, '')); // $ROOT/docs/a.html is docs/a.html
/** The files a command names that may be its work: { id, paths }. Whether it made them shows in the time they were changed. */
export const namedIn = (r) => (r?.type !== 'assistant' || r.isSidechain || !Array.isArray(r.message?.content) ? [] : r.message.content.flatMap((x) => { const paths = x.type === 'tool_use' && SHELL.test(x.name) ? each(NAMED, x.input?.command).filter(looks) : []; return paths.length ? [{ id: x.id, paths }] : []; }));
const all = (re, s) => [...String(s ?? '').matchAll(re)].map((m) => m[1]);

/** The paths one transcript row shows, as they are written there. */
export function shownIn(r) {
  if (r?.type !== 'assistant' || r.isSidechain || !Array.isArray(r.message?.content)) return [];
  return r.message.content.flatMap((x) => (x.type === 'text' ? [...all(LINK, x.text), ...all(CODE, x.text).filter((p) => POINTED.test(p) || looks(p)), ...all(ASKED, x.text), ...all(INBROWSER, x.text)]
    : x.type !== 'tool_use' ? [] : [...(x.name === 'Write' || x.name === 'Edit' ? [String(x.input?.file_path ?? '')] : SHELL.test(x.name) ? all(INTO, x.input?.command) : []).filter(looks), ...(SHELL.test(x.name) ? each(OPENS, x.input?.command).filter((p) => SHOWN.test(p)) : [])]));
}
/** A path inside the folder, with links followed; null when it is not a file there, or is a hidden one. */
export function inside(folder, path, hidden = false) {
  try {
    const root = realpathSync(folder), full = realpathSync(resolve(root, path)), rel = relative(root, full);
    return rel && !isAbsolute(rel) && rel.split(sep)[0] !== '..' && (hidden || !rel.split(sep).some((p) => p.startsWith('.') || p === 'node_modules')) && statSync(full).isFile() ? { full, rel: rel.split(sep).join('/') } : null;
  } catch { return null; }
}
/** The project's file a link in a chat goes to, with its line: "src/a.ts:12" or "src/a.ts#L12". Null when it is not there. */
export function linked(folder, written) {
  let p = String(written ?? '').trim(), line = 0; const at = /(?:#L(\d{1,7})(?:-L?\d+)?|:(\d{1,7})(?::\d+|-\d+)?)$/.exec(p); if (at) { line = Number(at[1] ?? at[2]); p = p.slice(0, at.index); }
  try { p = /^file:/i.test(p) ? fileURLToPath(p) : decodeURIComponent(p); } catch { /* as it is */ } if (!p || /^[a-z][a-z+.-]+:/i.test(p)) return null;
  const q = process.platform === 'win32' ? p.replace(/^\/([a-z])\//i, '$1:/') : p, f = inside(folder, q, true) ?? below(folder, q); return f && { file: f.full, line };
}
/**
 * A path written from a folder of the project, after a `cd` the transcript does not tell: "game/a.html" for
 * "app/game/a.html". Taken only when one folder has it, and never for a bare name.
 */
function below(folder, p) {
  if (isAbsolute(p) || !/[\\/]/.test(p) || p.startsWith('.')) return null;
  let dirs; try { dirs = readdirSync(folder, { withFileTypes: true }); } catch { return null; }
  const found = dirs.filter((d) => d.isDirectory() && !d.name.startsWith('.') && d.name !== 'node_modules').flatMap((d) => inside(folder, join(folder, d.name, p)) ?? []);
  return found.length === 1 ? found[0] : null;
}
function place(folder, cwd, written) {
  let p = written.trim(); try { p = /^file:/i.test(p) ? fileURLToPath(p) : decodeURIComponent(p); } catch { /* as it is */ } if (/^[a-z][a-z+.-]+:/i.test(p)) return null; // A web address
  if (process.platform === 'win32') p = p.replace(/^\/([a-z])\//i, '$1:/'); return inside(folder, p) ?? (cwd ? inside(folder, resolve(cwd, p)) : null) ?? below(folder, p);
}

const read = new Map();
const find = (id, home) => { try { for (const d of readdirSync(join(home, 'projects'))) { const p = join(home, 'projects', d, `${id}.jsonl`); try { statSync(p); return p; } catch { /* another folder */ } } } catch { /* none */ } return null; };
/** The newest ones first. A transcript can be 200 MB: its last part is read once, then only what is added. */
export function outputsOf(id, folder, { home = join(homedir(), '.claude') } = {}) {
  if (!/^[\w-]{1,64}$/.test(id)) return []; let s = read.get(id); if (!s) { const path = find(id, home); if (!path) return []; read.set(id, s = { path, at: -1, paths: new Map(), runs: new Map(), maybe: [] }); }
  let fd; try {
    const { size } = statSync(s.path); if (s.at < 0 || size < s.at) s.at = Math.max(0, size - FIRST);
    if (size > s.at) {
      fd = openSync(s.path, 'r'); const b = Buffer.alloc(size - s.at), text = b.subarray(0, readSync(fd, b, 0, b.length, s.at)), end = text.lastIndexOf(10) + 1; s.at += end; // A line still being written waits for the next look
      for (const l of text.toString('utf8', 0, end).split('\n')) {
        const over = s.runs.size && l.includes('tool_result') ? [...s.runs.keys()].filter((k) => l.includes(k)) : []; if (!over.length && !ANY.test(l)) continue; let r; try { r = JSON.parse(l); } catch { continue; }
        for (const p of shownIn(r)) s.paths.set(`${r.cwd ?? ''}\n${p}`, [r.cwd, p]);
        for (const n of namedIn(r)) s.runs.set(n.id, { cwd: r.cwd, paths: n.paths, from: Date.parse(r.timestamp) });
        if (r.type === 'user') for (const k of over) { const { cwd, paths, from } = s.runs.get(k); s.runs.delete(k); for (const p of paths) s.maybe.push({ cwd, p, from, to: Date.parse(r.timestamp) }); }
      }
      for (const { cwd, p, from, to } of s.maybe.splice(0)) { const f = place(folder, cwd, p), t = f && statSync(f.full).mtimeMs; if (f && t >= from - 1000 && t <= to + 1000) s.paths.set(`${cwd ?? ''}\n${p}`, [cwd, p]); }
    }
  } catch { read.delete(id); } finally { if (fd !== undefined) closeSync(fd); }
  const out = new Map(); for (const [cwd, p] of s.paths.values()) { const f = place(folder, cwd, p); if (f) out.set(process.platform === 'win32' ? f.full.toLowerCase() : f.full, f); } // One file, however its drive was written
  return [...out.values()].map((f) => ({ file: f.rel, name: basename(f.rel), at: Math.round(statSync(f.full).mtimeMs), kind: /\.html?$/i.test(f.rel) ? 'page' : /\.pdf$/i.test(f.rel) ? 'pdf' : /\.md$/i.test(f.rel) ? 'text' : 'picture' })).sort((a, b) => b.at - a.at).slice(0, MOST);
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.md': 'text/plain; charset=utf-8', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
/**
 * One file for the viewer: an output, or what an output page loads from beside or below it. The sandbox header is the
 * lock: the page runs as a stranger, so its scripts cannot use Doppelgeist, which can run commands.
 */
export function viewFile(id, folder, path, options) {
  const f = inside(folder, path), type = f && TYPES[extname(f.rel).toLowerCase()]; if (!type) return null;
  const dir = (p) => p.slice(0, p.lastIndexOf('/') + 1), list = outputsOf(id, folder, options); if (!list.some((o) => o.file === f.rel || (/\.md$/i.test(f.rel) ? false : (o.kind === 'page' && !/\.html?$/i.test(f.rel) && dir(o.file) && f.rel.startsWith(dir(o.file))) || (o.kind === 'page' && dir(o.file) === dir(f.rel))))) return null;
  return { body: readFileSync(f.full), headers: { 'Content-Type': type, 'Content-Security-Policy': 'sandbox allow-scripts', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } };
}
