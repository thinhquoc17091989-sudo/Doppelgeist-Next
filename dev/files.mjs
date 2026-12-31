/**
 * The files of a project, found for “@” in a message box (src/ghosts/mention.ts): those git knows of or would add, so what
 * it ignores stays out; in a folder without git, what is there. Only names are read, never what is in a file.
 */
import { execFile } from 'node:child_process';
import { statSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { onPath } from '../bin/system-program.mjs';

const MOST = 50000, DEEP = 12, FRESH = 10000, SKIP = new Set(['.git', 'node_modules', '__pycache__', '.venv', 'venv']);
export const SHOWN = 40;

const fromGit = (folder) => new Promise((done) => {
  try { execFile(onPath('git'), ['-c', 'core.fsmonitor=false', 'ls-files', '--cached', '--others', '--exclude-standard', '-z'], { cwd: folder, windowsHide: true, timeout: 10000, maxBuffer: 32 * 1024 * 1024 }, (e, out) => done(e ? null : [...new Set(out.split('\0').filter(Boolean))].slice(0, MOST))); }
  catch { done(null); }
});
async function walked(folder) {
  const out = [], next = [['', 0]];
  for (let i = 0; i < next.length && out.length < MOST; i++) {
    const [at, deep] = next[i];
    let l = []; try { l = await readdir(join(folder, at), { withFileTypes: true }); } catch { continue; }
    for (const e of l) { const rel = at ? `${at}/${e.name}` : e.name; if (e.isFile()) out.push(rel); else if (e.isDirectory() && !SKIP.has(e.name) && deep < DEEP) next.push([rel, deep + 1]); }
  }
  return out;
}
const seen = new Map();
/** Every file, as a path from the folder with forward slashes. Kept for a few seconds: it is asked at each letter. */
export function filesOf(folder, { fresh = FRESH } = {}) {
  const was = seen.get(folder); if (was && Date.now() - was.at < fresh) return was.got;
  const got = fromGit(folder).then((l) => l ?? walked(folder)); seen.set(folder, { at: Date.now(), got }); return got;
}

const depth = (p) => p.split('/').length, name = (p) => p.slice(p.lastIndexOf('/') + 1);
const plain = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Whether the letters come in this order: "chdk" finds "chatdock". */
const scattered = (q, s) => { let i = 0; for (const c of s) if (c === q[i] && ++i === q.length) return true; return false; };
/**
 * Those that fit, best first. With `*` (anything) or `?` (one letter) it is a pattern for the whole name, or, with a
 * slash in it, for the end of the path. Without, it is looked for in the name, then in the path.
 */
export function matching(files, typed) {
  const q = String(typed ?? '').replace(/\\/g, '/').replace(/\*+/g, '*').slice(0, 200).toLowerCase();
  let rank;
  if (!q) rank = (p) => (/(^|\/)\./.test(p) ? 1 : 0); // Nothing typed yet: the hidden ones come last
  else if (/[*?]/.test(q)) {
    const whole = q.includes('/'), re = new RegExp(`${whole ? '(^|/)' : '^'}${q.split(/([*?])/).map((x) => (x === '*' ? '.*' : x === '?' ? '.' : plain(x))).join('')}$`);
    rank = (p) => (re.test(whole ? p : name(p)) ? 0 : 9);
  } else rank = (p) => { const n = name(p); return n === q ? 0 : n.startsWith(q) ? 1 : n.includes(q) ? 2 : p.includes(q) ? 3 : q.length > 2 && scattered(q, n.replace(/(?<=.)\.[^.]*$/, '')) ? 4 : 9; }; // Not over the ending: its letters fit too much
  return files.map((f) => [rank(f.toLowerCase()), f]).filter(([r]) => r < 9).sort(([a, x], [b, y]) => a - b || depth(x) - depth(y) || (q ? x.length - y.length : 0) || x.localeCompare(y)).map(([, f]) => f);
}
/** The first that fit and are still there, and how many fit in all. */
export async function findFiles(folder, typed) {
  const all = matching(await filesOf(folder), typed), files = []; let gone = 0;
  for (const f of all) { if (files.length >= SHOWN) break; let is = false; try { is = statSync(join(folder, f)).isFile(); } catch { /* removed since */ } if (is) files.push(f); else gone++; }
  return { files, total: all.length - gone };
}
