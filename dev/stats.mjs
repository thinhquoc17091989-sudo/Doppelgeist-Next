/**
 * What you asked, and what came of it: every request in Claude Code's records on this computer, with the files its
 * editing tools changed (a terminal command does not say which) and the commits it made before the next one. Only reads. Claude Code deletes old records
 * (after 30 days, unless its cleanupPeriodDays says otherwise), so that is as far back as this goes.
 */
import { createReadStream, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { folderKey, midway, own, peerOf, textOf } from './sessions.mjs';

const CLAUDE = () => join(homedir(), '.claude');
const list = (dir) => { try { return readdirSync(dir, { withFileTypes: true }); } catch { return []; } };
const COMMIT = /\bgit\b[^\n;&|]*?\scommit\b/;
const EDITS = /^(Edit|Write|NotebookEdit|MultiEdit)$/;
/** What Claude Code writes in a person's place: an interruption, a command, a notice. */
const NOT_TYPED = /^\s*(\[Request interrupted|<(command-|local-command-|bash-|task-notification))/;
/** Only lines that can matter are parsed: most of a record is tool output and bookkeeping. */
const WANTED = ['"type":"user"', '"type":"assistant"', '"queued_command"', '-title"'];
const MOST = 2000;

export const fresh = () => ({ asks: [], open: new Map(), folder: '', title: '' });

function asked(state, r, text) {
  const t = text.replace(/<\/?pasted_content[^>]*>/g, '').trim();
  if (t) state.asks.push({ uuid: r.uuid ?? '', at: Date.parse(r.timestamp) || 0, text: t.length > MOST ? `${t.slice(0, MOST)}…` : t, files: new Set(), commits: 0 });
}

/** One row of a record, added to what is known of that session. */
export function take(state, r) {
  if (!state.folder && typeof r.cwd === 'string') state.folder = r.cwd;
  if (r.type === 'custom-title' && r.customTitle) { state.title = String(r.customTitle); state.named = true; } else if (r.type === 'ai-title' && r.aiTitle && !state.named) state.title = String(r.aiTitle);
  const waiting = r.isSidechain ? '' : midway(r); // Written while it was working
  if (waiting) { if (!peerOf(waiting)) asked(state, r, waiting); return; }
  const c = r.message?.content, parts = typeof c === 'string' ? [{ type: 'text', text: c }] : Array.isArray(c) ? c : [];
  if (r.type === 'assistant') {
    for (const x of parts) {
      if (x.type !== 'tool_use') continue;
      const file = EDITS.test(x.name) ? String(x.input?.file_path ?? x.input?.notebook_path ?? '') : '';
      if (file) state.open.set(x.id, { file });
      else if ((x.name === 'Bash' || x.name === 'PowerShell') && COMMIT.test(String(x.input?.command ?? ''))) state.open.set(x.id, { commit: true });
    }
    return;
  }
  if (r.type !== 'user') return;
  for (const x of parts) { // What a tool did, when it did not fail
    const done = x.type === 'tool_result' && state.open.get(x.tool_use_id), last = state.asks.at(-1);
    if (!done) continue;
    state.open.delete(x.tool_use_id);
    if (x.is_error !== true && last) { if (done.file) last.files.add(done.file); else last.commits += 1; }
  }
  if (r.isSidechain || r.isMeta || r.isCompactSummary || (r.origin?.kind && r.origin.kind !== 'human') || parts.some((x) => x.type === 'tool_result')) return;
  const raw = textOf(parts);
  if (NOT_TYPED.test(raw) || peerOf(raw)) return;
  asked(state, r, own(raw) || (parts.some((x) => x.type === 'image') ? 'Sent a picture' : ''));
}

// A record only grows, so each is read once and then from where it was left.
const kept = new Map(), busy = new Map();
async function read(path) {
  const size = statSync(path).size;
  let k = kept.get(path);
  if (!k || size < k.at) { k = { at: 0, state: fresh() }; kept.set(path, k); }
  if (size <= k.at) return k.state;
  let parts = []; // One line can be megabytes, over many pieces
  for await (const piece of createReadStream(path, { start: k.at, end: size - 1 })) {
    let from = 0;
    for (let end = piece.indexOf(10); end >= 0; end = piece.indexOf(10, from)) {
      parts.push(piece.subarray(from, end));
      const line = parts.length === 1 ? parts[0] : Buffer.concat(parts);
      parts = []; from = end + 1; k.at += line.length + 1;
      if (WANTED.some((w) => line.includes(w))) try { take(k.state, JSON.parse(line.toString('utf8'))); } catch { /* not a row */ }
    }
    if (from < piece.length) parts.push(piece.subarray(from)); // A line still being written is read again next time
  }
  return k.state;
}
/** Two that ask at the same moment wait for one reading: a second one would count every row twice. */
function once(path) {
  if (!busy.has(path)) busy.set(path, read(path).finally(() => busy.delete(path)));
  return busy.get(path);
}

/** Every request still on record, the newest first. */
export async function readStats({ home = CLAUDE() } = {}) {
  const out = [], seen = new Set();
  for (const d of list(join(home, 'projects'))) {
    if (!d.isDirectory()) continue;
    for (const f of list(join(home, 'projects', d.name))) {
      if (!f.isFile() || !f.name.endsWith('.jsonl')) continue;
      let s; try { s = await once(join(home, 'projects', d.name, f.name)); } catch { continue; } // Gone since it was listed
      if (!s.folder) continue;
      const project = basename(s.folder.replace(/\\/g, '/')) || s.folder, key = folderKey(s.folder), id = f.name.slice(0, -6);
      for (const a of s.asks) {
        if (a.uuid) { if (seen.has(a.uuid)) continue; seen.add(a.uuid); } // A session carried on in a new record repeats the old rows
        out.push({ id, key, project, title: s.title, at: a.at, text: a.text, files: a.files.size, commits: a.commits });
      }
    }
  }
  return out.sort((a, b) => b.at - a.at);
}

/** The calendar days before today: 0 is today. */
export const daysAgo = (at, now = Date.now()) => Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5);
/** The three numbers of the last `days` days, today among them. */
export function totals(asks, days = 7, now = Date.now()) {
  const l = asks.filter((a) => daysAgo(a.at, now) < days);
  return { requests: l.length, files: l.reduce((n, a) => n + a.files, 0), commits: l.reduce((n, a) => n + a.commits, 0) };
}
