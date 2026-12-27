/**
 * What a session changed since your last message, for the small review card under its chat: the files with their exact
 * lines, and whether a test ran after the last change. All of it is read from the session's own transcript, so the work
 * of another session in the same folder is not mixed in. Only what it changed from the terminal has to come from Git.
 */
import { onPath, TASKKILL } from '../bin/system-program.mjs';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { closeSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { ruleFile, wordsIn } from './rules.mjs';
import { kindOf } from './sessions.mjs';

const EDITS = /^(Edit|Write|NotebookEdit|MultiEdit)$/, TEXT = /\.(md|mdx|txt|rst|adoc)$/i, TEST = /(^|\/)(tests?|__tests__|specs?)\/|[._-](test|spec)\.\w+$|(^|\/)test_[^/]+$/i, DULL = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|[^/]+\.(lock|snap|min\.js|map))$|(^|\/)(dist|build|out)\//i;
const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.filter((x) => x?.type === 'text').map((x) => x.text).join('\n') : '');
const saidIn = (c) => textOf(c).replace(/<(system-reminder|ide_\w+|command-\w+|local-command-\w+|task-notification)>[\s\S]*?<\/\1>/g, '').trim();
/** Whether a row is a request of the person: the work after it is what gets reviewed. */
export function asksIn(r) {
  if (r?.type !== 'user' || r.isMeta || r.isSidechain || r.isCompactSummary) return false; const c = r.message?.content; if (Array.isArray(c) && c.some((x) => x?.type === 'tool_result')) return false;
  if (Array.isArray(c) && c.some((x) => x?.type === 'image')) return true; const t = saidIn(c); return !!t && !t.startsWith('[Request interrupted');
}
/** What the output of a test run says. Many failures come back as a success, because the command ended in a pipe. Null when it says nothing. */
export function resultOf(output, error) {
  const t = String(output ?? '').replace(/\u001b\[[\d;]*m/g, ''), n = [...t.matchAll(/\b(\d+) (?:tests? )?(?:passed|passing)\b/gi)].map((m) => Number(m[1])).at(-1) ?? 0;
  if (error || /\b[1-9]\d* (?:tests? )?(?:failed|failing)\b|^\s*(?:FAIL|FAILED)\b|\bfailures=[1-9]/m.test(t)) return { ok: false, n: 0 }; return n || /^ok\s|^OK\b|\bPassed!/m.test(t) ? { ok: true, n } : null;
}
const cutLine = (l) => (l.length > 400 ? `${l.slice(0, 400)}…` : l);
/** The lines an edit took away and put in, as `[-+ ]text`, and `@` between two places. */
function linesOf(name, input, result) {
  const p = Array.isArray(result?.structuredPatch) ? result.structuredPatch : []; if (p.length) return p.flatMap((h) => ['@', ...(Array.isArray(h.lines) ? h.lines : []).map(String)]);
  if (name === 'Write') return ['@', ...String(input.content ?? '').replace(/\n$/, '').split('\n').map((l) => `+${l}`)];
  const one = (e) => ['@', ...(e.old_string ? String(e.old_string).split('\n').map((l) => `-${l}`) : []), ...(e.new_string ? String(e.new_string).split('\n').map((l) => `+${l}`) : [])]; return Array.isArray(input.edits) ? input.edits.flatMap(one) : one(input);
}
/** The last turn of some transcript rows: every file with its lines, the last test, and whether the terminal changed files. */
export function lastTurn(rows) {
  const from = rows.findLastIndex(asksIn), out = { start: Date.parse(rows[from]?.timestamp) || 0, end: 0, whole: from >= 0, asked: '', files: new Map(), test: null, changed: 0, shell: false }, open = new Map();
  for (let i = from; i >= 0 && !out.asked; i--) if (asksIn(rows[i])) out.asked = wordsIn(saidIn(rows[i].message.content)); // Not “yes” or “go on”, but what that was about
  for (const r of rows.slice(Math.max(0, from))) {
    if (r.isSidechain) continue; const at = Date.parse(r.timestamp) || 0, c = r.message?.content; if (r.type === 'user' || r.type === 'assistant') out.end = Math.max(out.end, at); if (!Array.isArray(c)) continue;
    for (const x of c) {
      if (r.type === 'assistant' && x.type === 'tool_use') open.set(x.id, x); if (r.type !== 'user' || x.type !== 'tool_result') continue;
      const u = open.get(x.tool_use_id), i = u?.input ?? {}; if (!u) continue; open.delete(x.tool_use_id);
      if (EDITS.test(u.name)) { const f = String(i.file_path ?? i.notebook_path ?? ''); if (x.is_error || !f) continue; const old = out.files.get(f) ?? { lines: [], at: 0, made: r.toolUseResult?.type === 'create' }; old.lines.push(...linesOf(u.name, i, r.toolUseResult)); old.at = at; out.files.set(f, old); if (!TEXT.test(f)) out.changed = at; }
      else if (u.name === 'Bash' || u.name === 'PowerShell') { const k = kindOf(u.name, i); if (k === 'build') out.shell = true; if (k === 'test') { const t = resultOf(textOf(x.content), x.is_error === true); if (t) out.test = { ...t, at }; } }
    }
  }
  return out;
}

const paths = new Map(), turns = new Map();
function pathOf(id, home) { const k = `${home} ${id}`; if (!paths.has(k)) for (const d of readdirSync(join(home, 'projects'))) { const p = join(home, 'projects', d, `${id}.jsonl`); try { statSync(p); paths.set(k, p); break; } catch { /* another folder */ } } return paths.get(k); }
/** The last turn from the end of a transcript, which can be 100 MB. Read again only when it grew. */
function turnOf(id, home) {
  const path = pathOf(id, home); if (!path) return null; const { size, mtimeMs } = statSync(path), mark = `${size}:${mtimeMs}`, had = turns.get(path); if (had?.mark === mark) return had.turn; const fd = openSync(path, 'r');
  try { for (let n = 1 << 20; ; n *= 4) { const b = Buffer.alloc(Math.min(n, size)), got = readSync(fd, b, 0, b.length, size - b.length), rows = b.toString('utf8', 0, got).split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }), turn = lastTurn(rows); if (turn.whole || n >= size || n > 3e7) { turns.set(path, { mark, turn }); return turn; } } } finally { closeSync(fd); }
}
const git = (folder, ...a) => { try { return execFileSync(onPath('git'), a, { cwd: folder, encoding: 'utf8', timeout: 4000, maxBuffer: 2e7, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; } };
const inFolder = (folder, f) => { const r = relative(resolve(folder), resolve(folder, f)); return r && !r.startsWith('..') && !isAbsolute(r) ? r.replace(/\\/g, '/') : ''; };
/** Files the terminal may have changed: those Git finds changed, saved while the session was at work. */
function fromShell(folder, turn, known) {
  // Git names files from the top of the repository. Where the folder sits in it is asked of Git too: two spellings of one path (RUNNER~1 and runneradmin) do not compare
  const [top, prefix = ''] = git(folder, 'rev-parse', '--show-toplevel', '--show-prefix').split('\n'); if (!top) return [];
  return git(folder, 'status', '--porcelain', '-z', '--no-renames', '--untracked-files=all', '--', '.').split('\0').filter(Boolean).map((l) => l.slice(3)).filter((p) => p.startsWith(prefix)).map((p) => inFolder(folder, p.slice(prefix.length))).filter((f) => { if (!f || known.has(f.toLowerCase())) return false; try { const m = statSync(join(folder, f)).mtimeMs; return m >= turn.start && m <= turn.end + 2000; } catch { return false; } }).slice(0, 30);
}
const weight = (f) => (DULL.test(f) ? 0 : TEXT.test(f) ? 1 : TEST.test(f) ? 2 : 3), count = (l, c) => l.filter((x) => x[0] === c).length;

/* What you answered, in your home folder: { session: { end, what: 'ok' | 'wrong', words, rule } } */
const answers = (file) => { try { const o = JSON.parse(readFileSync(file, 'utf8')); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
export const answerOf = (id, file) => answers(file)[id] ?? null;
export function answer(id, end, what, file, more) { const o = answers(file); delete o[id]; o[id] = { end, what, ...more }; mkdirSync(dirname(file), { recursive: true }); writeFileSync(`${file}.new`, JSON.stringify(Object.fromEntries(Object.entries(o).slice(-300)))); renameSync(`${file}.new`, file); }

/** What you wrote to a session after some moment, first of all: what was wrong with its result, in your words. */
export function saidAfter(id, end, { home = join(homedir(), '.claude') } = {}) {
  const path = pathOf(id, home); if (!path) return ''; const { size } = statSync(path), b = Buffer.alloc(Math.min(size, 16 << 20)), fd = openSync(path, 'r'); let got = 0; try { got = readSync(fd, b, 0, b.length, size - b.length); } finally { closeSync(fd); }
  for (const l of b.toString('utf8', 0, got).split('\n')) { if (!/"type":\s*"user"/.test(l)) continue; let r; try { r = JSON.parse(l); } catch { continue; } if (Date.parse(r.timestamp) > end && asksIn(r)) { const t = wordsIn(saidIn(r.message.content)); if (t) return t; } } return '';
}

/* The project's own tests, run because you clicked: one run in a folder at a time */
const runs = new Map(), canTest = (folder) => { try { const t = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')).scripts?.test; return typeof t === 'string' && !!t.trim() && !/no test specified/.test(t); } catch { return false; } };
export function runTests(folder, { command = ['npm', ['test']], limit = 600_000 } = {}) {
  if (!canTest(folder)) return 'This project has no “npm test”. Ask the session to test it.'; const k = resolve(folder).toLowerCase(); if (runs.get(k)?.busy) return null; const run = { at: Date.now(), busy: true, ok: false, n: 0 }; runs.set(k, run);
  const env = { ...process.env, CI: '1' }; for (const v of Object.keys(env)) if (/^(ELECTRON_|VSCODE_)/.test(v)) delete env[v]; const win = process.platform === 'win32'; let text = '';
  const p = spawn(...(win ? [[command[0], ...command[1]].join(' ')] : [command[0], command[1]]), { cwd: resolve(folder).replace(/^[a-z]:/, (d) => d.toUpperCase()), env, shell: win, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }), add = (b) => { text = (text + b).slice(-60_000); }; p.stdout.on('data', add); p.stderr.on('data', add); // Some test programs do not find their files under c:\ in small letters
  const over = setTimeout(() => { if (win && p.pid) spawnSync(TASKKILL, ['/pid', String(p.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }); else p.kill(); }, limit), done = (code) => { clearTimeout(over); if (!run.busy) return; const r = resultOf(text, code !== 0); Object.assign(run, { busy: false, ok: code === 0, n: r?.n ?? 0 }); }; p.once('error', () => done(1)); p.once('close', done); return null;
}

/**
 * The card of one session, or null when its last turn changed nothing. `tests` says how far the result can be trusted:
 * 'ok', 'failed', 'stale' when it changed code after the test, 'none' when nothing was tested, 'text' when only text changed.
 */
export function reviewOf(s, folder, { home = join(homedir(), '.claude'), file, others = [] } = {}) {
  try {
    const turn = turnOf(s.id, home); if (!turn) return null; let card = turn.card;
    if (!card) {
      const files = [...turn.files].flatMap(([f, x]) => { const r = inFolder(folder, f); return r ? [{ f: r, a: count(x.lines, '+'), d: count(x.lines, '-'), ...(x.made ? { made: true } : {}) }] : []; }), known = new Set(files.map((x) => x.f.toLowerCase()));
      if (turn.shell) files.push(...fromShell(folder, turn, known).map((f) => ({ f, a: 0, d: 0, shell: true }))); const code = turn.changed || files.some((x) => x.shell && !TEXT.test(x.f));
      for (const o of others.slice(0, 8)) { const t = turnOf(o.id, home); if (!t || t.end < turn.start || t.start > turn.end) continue; for (const f of t.files.keys()) { const x = files.find((y) => y.f.toLowerCase() === inFolder(folder, f).toLowerCase()); if (x) x.also ??= o.title; } }
      files.sort((x, y) => weight(y.f) - weight(x.f) || y.a + y.d - x.a - x.d || x.f.localeCompare(y.f));
      card = turn.card = { start: turn.start, end: turn.end, asked: turn.asked || s.title || '', files, tests: !code ? 'text' : !turn.test ? 'none' : !turn.test.ok ? 'failed' : turn.changed > turn.test.at ? 'stale' : 'ok', n: turn.test?.n ?? 0 };
    }
    if (!card.files.length) return null; const run = runs.get(resolve(folder).toLowerCase()), a = file ? answers(file)[s.id] : null, mine = run && run.at >= card.end ? run : null;
    const r = { ...card, ...(mine && !mine.busy ? { tests: mine.ok ? 'ok' : 'failed', n: mine.n } : {}), running: !!mine?.busy, can: canTest(folder), done: a?.end === card.end && (a.what === 'ok' || a.what === 'wrong') ? a.what : '', again: a?.what === 'wrong' && card.start > a.end };
    if (r.done === 'ok' && a.rule) r.rule = { text: a.words, is: a.rule, file: ruleFile(folder) }; return r;
  } catch { return null; }
}
/** The changed lines of one file on the card. */
export function linesFor(id, folder, f, { home = join(homedir(), '.claude') } = {}) {
  const turn = turnOf(id, home), x = turn?.card?.files.find((y) => y.f === f); if (!x) return null; let l;
  if (!x.shell) l = [...turn.files].filter(([p]) => inFolder(folder, p) === f).flatMap(([, y]) => y.lines);
  else { l = git(folder, 'diff', 'HEAD', '--no-color', '--', f).split('\n').filter((y) => !/^(diff |index |--- |\+\+\+ |new file|old mode|new mode|\\ )/.test(y)).map((y) => (y.startsWith('@@') ? '@' : y)); if (l.length < 2) l = ['@', ...readFileSync(join(folder, f), 'utf8').slice(0, 2e5).split('\n').map((y) => `+${y}`)]; }
  return { lines: l.slice(0, 600).map(cutLine), more: Math.max(0, l.length - 600) };
}
