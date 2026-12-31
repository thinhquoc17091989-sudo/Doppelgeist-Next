/**
 * The AI sessions on this computer, grouped into tools: one tool is one folder, and a session belongs to the
 * folder it started in (many move to another folder while they work). Only reads. Claude Code writes both
 * sources and documents neither, so anything missing or odd is skipped and never an error:
 *   ~/.claude/sessions/<pid>.json        one file per running session: its name, folder, and busy or idle
 *   ~/.claude/projects/<folder>/*.jsonl  one transcript per session, kept after it ends
 */
import { closeSync, openSync, readdirSync, readFileSync, readSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';

const HOUR = 36e5, CLAUDE = () => join(homedir(), '.claude');
const list = (dir) => { try { return readdirSync(dir, { withFileTypes: true }); } catch { return []; } };
/** Two spellings of one Windows folder (c:\ and C:\, / and \) are the same folder. */
export const folderKey = (dir, platform = process.platform) => { const d = resolve(dir).replace(/[\\/]+$/, ''); return platform === 'win32' ? d.replace(/\//g, '\\').toLowerCase() : d; };

export function alive(pid) { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } }

/** The name of a running session, when somebody gave it one. Claude Code's placeholder (the folder and two characters) says nothing. */
function named(s) {
  const name = typeof s.name === 'string' ? s.name : '';
  if (s.nameSource === 'derived') return '';
  return !s.nameSource && new RegExp(`^${basename(s.cwd).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-[0-9a-f]{2}$`, 'i').test(name) ? '' : name; // An older version says nothing about it
}
/** A title from what a person asked first, for a session that has none yet: its first sentence, kept short. */
export function titleOf(text) {
  const t = String(text ?? '');
  if (t.startsWith('Doppelgeist Draw mode:') || t.startsWith('Read .doppel/ai/map-architecture.md')) return 'Drawing the architecture';
  const line = t.replace(/<\/?pasted_content[^>]*>|\[Image[^\]]*\]/g, ' ').split('\n').map((l) => l.replace(/^\s*(#+|>+|[-*]|\d+[.)])\s+/, '').replace(/`|\*\*/g, '').replace(/\s+/g, ' ').trim()).find(Boolean) ?? '';
  const first = line.split(/(?<=[.?!])\s/)[0], short = first.length >= 12 ? first : line;
  if (short.length <= 50) return short.replace(/[.:,;]$/, '');
  const cut = short.slice(0, 50); return `${cut.slice(0, cut.lastIndexOf(' ') > 25 ? cut.lastIndexOf(' ') : 50).replace(/[.:,;]$/, '')}…`;
}

/** The sessions that run now. A file whose process is gone was left behind by a crash. */
export function runningSessions({ home = CLAUDE(), isAlive = alive } = {}) {
  const out = [];
  for (const f of list(join(home, 'sessions'))) {
    if (!f.isFile() || !f.name.endsWith('.json')) continue;
    try {
      const s = JSON.parse(readFileSync(join(home, 'sessions', f.name), 'utf8'));
      if (typeof s.sessionId !== 'string' || typeof s.cwd !== 'string' || !s.cwd || !Number.isInteger(s.pid) || !isAlive(s.pid)) continue;
      out.push({ id: s.sessionId, pid: s.pid, name: named(s), folder: s.cwd, status: s.status === 'busy' || s.status === 'waiting' ? s.status : 'idle', app: typeof s.entrypoint === 'string' ? s.entrypoint : '', since: Number(s.statusUpdatedAt) || Number(s.updatedAt) || 0 });
    } catch { /* being written, or not ours */ }
  }
  return out;
}

const TESTS = /\b(vitest|jest|pytest|mocha|playwright|cypress|ctest|gtest|tsc|eslint|ruff|mypy)\b|\b(npm|pnpm|yarn|cargo|go|dotnet|mvn|gradle|make)\b[^|;&\n]*\btest\b|\bnode --(test|check)\b|--headless/i;
const WRITES = /(^|[\s;&|(])(sed -i|tee|mv|cp|mkdir|touch|git (add|commit|apply)|npm (i|install)|patch)\b|(^|[^0-9&>])>{1,2}\s*["']?[\w./~$]|<<\s*['"]?\w+/;
/** What one tool call is: read, build or test; null when it says nothing about that. */
export function kindOf(name, input = {}) {
  if (/^(Edit|Write|NotebookEdit|MultiEdit)$/.test(name)) return 'build';
  if (/^(Read|Grep|Glob|WebFetch|WebSearch|LS)$/.test(name)) return 'read';
  if (name === 'Bash' || name === 'PowerShell') { const c = String(input.command ?? '').replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\2(?=\n|$)/g, '<<$2$3'); /* not what it writes */ return TESTS.test(c) ? 'test' : WRITES.test(c) || /\b(Set|Add|New|Out)-(Content|Item|File)\b/.test(c) ? 'build' : 'read'; }
  return null;
}
const file = (p) => basename(String(p ?? '').replace(/\\/g, '/')), clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t; };
/** One step in plain words, for the panel. */
function stepOf(name, input = {}) {
  const f = file(input.file_path ?? input.notebook_path);
  if (name === 'Read') return `Read ${f}`; if (kindOf(name) === 'build') return `${name === 'Write' ? 'Wrote' : 'Changed'} ${f}`;
  if (name === 'Bash' || name === 'PowerShell') return input.description ? clip(input.description, 90) : { test: 'Ran a check', build: 'Changed files from the terminal', read: 'Ran a command' }[kindOf(name, input)];
  if ((name === 'Agent' || name === 'Task') && input.description) return `Sent a helper: ${clip(input.description, 80)}`;
  if (name === 'Grep' || name === 'Glob') return `Searched for ${clip(input.pattern, 50)}`; if (name === 'WebSearch') return `Searched the web: ${clip(input.query, 60)}`; if (name === 'WebFetch') return 'Read a web page';
  return null;
}

/** What a transcript's last lines say: what was asked, the last steps, the last words, and a question left open. */
export function readRows(rows) {
  const out = { asked: '', steps: [], said: '', kind: 'read', question: null, model: '', effort: '', mode: '' }, open = new Map(); let kind = null, mid = '', last = 0;
  for (const r of rows) {
    if (r.isSidechain) continue; // A helper agent's own work
    if (r.type === 'last-prompt' && typeof r.lastPrompt === 'string' && r.lastPrompt !== out.asked && !peerOf(r.lastPrompt)) { out.asked = r.lastPrompt; mid = ''; } mid = midway(r) || mid;
    if (r.type === 'user' || r.type === 'assistant') last = Date.parse(r.timestamp) || last;
    if (r.type === 'assistant' && typeof r.message?.model === 'string' && r.message.model !== '<synthetic>') { out.model = clip(r.message.model, 60); out.effort = typeof r.effort === 'string' ? clip(r.effort, 20) : ''; }
    if (r.type === 'user' && typeof r.permissionMode === 'string') out.mode = clip(r.permissionMode, 20); // Each typed message says how it was to be asked
    const c = r.message?.content; if (!Array.isArray(c)) continue;
    for (const x of c) {
      if (r.type === 'assistant' && x.type === 'text' && x.text?.trim()) out.said = x.text;
      if (r.type === 'assistant' && x.type === 'tool_use') { open.set(x.id, x); const k = kindOf(x.name, x.input), s = stepOf(x.name, x.input); if (k) kind = k; if (s && out.steps.at(-1) !== s) out.steps.push(s); }
      if (r.type === 'user' && x.type === 'tool_result') open.delete(x.tool_use_id);
    }
    if (r.type === 'user' && !r.isMeta && !r.isCompactSummary && c.some((x) => x.type === 'text')) { open.clear(); out.steps = []; kind = null; } // A new request starts a new list
  }
  for (const x of open.values()) {
    const q = x.name === 'AskUserQuestion' && x.input?.questions?.[0];
    if (q?.question) out.question = { text: clip(q.question, 400), options: (Array.isArray(q.options) ? q.options : []).map((o) => clip(o?.label, 80)).filter(Boolean).slice(0, 4) };
    else if (x.name === 'ExitPlanMode') out.question = { text: 'The plan is ready. Should it start?', options: [] };
  }
  return { ...out, kind: kind ?? 'read', thinks: open.size === 0, last, asked: clip(mid || out.asked, 400), said: cut(out.said.trim(), 1500), steps: out.steps.slice(-5) };
}

/** A transcript from its two ends: it can be 100 MB. The end grows when one long line fills it. */
export function readTranscript(path, bytes = 262144) {
  const out = { folder: '', title: '', first: '', ...readRows([]) }; let fd;
  try {
    fd = openSync(path, 'r'); const size = statSync(path).size;
    const part = (at, n) => { const b = Buffer.alloc(Math.min(n, size)); return b.toString('utf8', 0, readSync(fd, b, 0, b.length, at)).split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }); }; // The cut line at an end does not parse
    let start = [], end = []; const has = (r) => typeof r.cwd === 'string' && r.cwd;
    for (let n = bytes; ; n *= 4) { start = part(0, n); if (n >= size || n > 16e6 || start.some(has)) break; } // A first message with a picture in it is one line of megabytes
    end = start;
    for (let n = bytes; size > bytes; n *= 4) { end = part(Math.max(0, size - n), n); if (n >= size || n > 4e6 || (end.some((r) => r.type === 'assistant') && (n > 1e6 || end.some((r) => r.permissionMode)))) break; }
    out.folder = start.find(has)?.cwd ?? '';
    for (const r of start) { // What was asked first: it stays, so a title made of it does not change with every message
      if (r.type !== 'user' || r.isMeta || r.isCompactSummary || r.isSidechain) continue;
      const said = own(textOf(r.message?.content)); if (said && !peerOf(said)) { out.first = clip(said, 400); break; }
    }
    for (const [type, key] of [['ai-title', 'aiTitle'], ['custom-title', 'customTitle']]) for (const r of [...start, ...end]) if (r.type === type && typeof r[key] === 'string' && r[key]) out.title = r[key];
    Object.assign(out, readRows(end));
  } catch { /* unreadable: no folder, so it is left out */ } finally { if (fd !== undefined) closeSync(fd); }
  return out;
}

/** The page shows a person's own words, not what the editor or Claude Code added around them. */
export const own = (s) => String(s ?? '').replace(/<(system-reminder|ide_\w+|command-\w+|local-command-\w+|task-notification)>[\s\S]*?<\/\1>/g, '').replace(/<\/?pasted_content\b[^>]*>\n?/g, '').trim() || slash(s); // What you pasted stays, without the marks around it
/** A skill or command someone used, the way they typed it. */
function slash(s) { const t = String(s ?? ''), n = /<command-name>\s*(\/[^<\s]{1,80})\s*<\/command-name>/.exec(t)?.[1]; return n ? `${n} ${/<command-args>([\s\S]*?)<\/command-args>/.exec(t)?.[1] ?? ''}`.trim() : ''; }
/** What Claude Code itself answered to a command, such as /context. */
const printed = (r) => (r.type === 'system' && r.subtype === 'local_command' ? (/<local-command-stdout>([\s\S]*?)<\/local-command-stdout>/.exec(String(r.content ?? ''))?.[1] ?? '').replace(/\u001b\[[\d;]*m/g, '').replace(/^\(no content\)$/, '').trim() : '');
const cut = (s, n) => (s.length > n ? `${s.slice(0, n).trimEnd()}…` : s);
/** As much of a message of yours as the chat keeps: enough to copy back what you pasted. */
export const yours = (s) => cut(String(s), 20000);
export const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.filter((x) => x?.type === 'text').map((x) => x.text).join('\n') : '');
/** What another Claude session wrote to this one, or a notice about it: nobody typed that here. { from, text }, without what Claude Code puts around it. */
export function peerOf(s) {
  const t = String(s ?? '').trim(), m = /^(?:Another Claude session sent a message[^\n]*\n)?\s*<cross-session-message\b([^>]*)>([\s\S]*?)(?:<\/cross-session-message>|$)/.exec(t);
  if (m) return { from: (/\bfrom-name="([^"]*)"/.exec(m[1])?.[1] ?? '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').slice(0, 80) || 'Another session', text: m[2].replace(/<artifact-content-authored-by-others\/>[\s\S]*$/, '').trim() };
  const a = /^(?:[^\n<]*\n)?\s*<agent-message\b([^>]*)>([\s\S]*?)(?:<\/agent-message>|$)/.exec(t); // The report of a helper it sent out itself
  if (a) return { agent: true, from: /\bfrom="([^"]{1,80})"/.exec(a[1])?.[1] ?? '', text: a[2].replace(/^\s*\[Subagent hand-back\][\s\S]*?The report follows:[^\S\n]*\n/, '').replace(/^ {2}/gm, '').trim() };
  const n = /^\[Cross-session [\w ]*notice\]\s*([\s\S]+)$/.exec(t); if (!n) return null; const from = /"([^"\n]{1,80})"/.exec(n[1])?.[1] ?? 'Another session'; return { from, text: /\bis idle now\b/.test(n[1]) ? 'Is idle now.' : n[1].trim() };
}
/** What a person wrote while the session was working. It is stored as an attachment, once the session has seen it. */
export function midway(r) { const a = r.type === 'attachment' && r.attachment; return a?.type === 'queued_command' && a.commandMode === 'prompt' && (a.origin?.kind ?? 'human') === 'human' ? own(textOf(a.prompt)) || 'Sent a picture' : ''; }
const pictures = (c) => (Array.isArray(c) ? c.filter((x) => x?.type === 'image').length : 0);
/** What happened in a session, oldest first: what you asked, what it said, and every step with its command and the end of its output. */
export function feedOf(rows, most = 200) {
  const names = new Map(), peerIn = (t) => { const p = peerOf(t), pipe = p && /<cross-session-message from="([^"]+)" from-name="/.exec(t)?.[1]; if (pipe) names.set(pipe, p.from); return p?.agent ? p : p && { ...p, from: names.get(p.from) ?? (/^\w+:/.test(p.from) ? 'Another session' : p.from) }; }; // A notice may name a session by its address
  // `sent` and `helpers`: what each helper was sent out for, by the call and by its id
  const out = [], steps = new Map(), sent = new Map(), helpers = new Map(); let queue = []; const drop = (l) => { queue = queue.filter((q) => !l.includes(q)); for (const q of l) out.splice(out.indexOf(q), 1); };
  for (const r of rows) {
    if (r.type === 'queue-operation') { // Sent while it works: shown at once, and marked until the session has seen it
      const p = peerIn(r.content), text = p ? p.text : own(r.content); if (r.operation === 'enqueue' && text) { const q = { ...(p ? { kind: p.agent ? 'agent' : 'peer', from: p.from } : { kind: 'you' }), at: Date.parse(r.timestamp) || 0, text: p?.agent ? cut(text, 12000) : p ? cut(text, 4000) : yours(text), waits: true }; queue.push(q); out.push(q); }
      if (r.operation === 'popAll') drop(queue); if (r.operation === 'remove' && r.reason !== 'absorbed_mid_turn') drop(queue.filter((q) => q.text === (q.kind === 'you' ? yours(text) : cut(text, 4000))).slice(0, 1)); continue;
    }
    const by = r.isSidechain ? null : peerIn(r.type === 'user' ? textOf(r.message?.content) : r.type === 'attachment' && r.attachment?.type === 'queued_command' ? textOf(r.attachment.prompt) : '');
    if (by) { const kind = by.agent ? 'agent' : 'peer', text = cut(by.text, by.agent ? 12000 : 4000), q = queue.find((x) => x.kind === kind && x.from === by.from && x.text === text); if (q) { q.waits = false; queue = queue.filter((x) => x !== q); } else if (text) out.push({ kind, from: by.from, at: Date.parse(r.timestamp) || 0, text }); continue; }
    const seen = r.isSidechain ? '' : midway(r); if (seen) { const text = yours(seen), q = queue.find((x) => x.text === text); if (q) { q.waits = false; q.pictures = pictures(r.attachment.prompt); queue = queue.filter((x) => x !== q); } else out.push({ kind: 'you', at: Date.parse(r.timestamp) || 0, text, pictures: pictures(r.attachment.prompt) }); continue; }
    const answer = r.isSidechain ? '' : printed(r); if (answer) { out.push({ kind: 'said', at: Date.parse(r.timestamp) || 0, text: cut(answer, 12000) }); continue; }
    if (r.isSidechain || r.isMeta || (r.type !== 'user' && r.type !== 'assistant')) continue;
    if (r.isCompactSummary) { const text = String(textOf(r.message?.content)).trim(); if (text) out.push({ kind: 'sum', at: Date.parse(r.timestamp) || 0, text: cut(text, 12000) }); continue; } // Written by Claude Code in a person's place, when a chat is compacted
    const at = Date.parse(r.timestamp) || 0, c = r.message?.content, parts = typeof c === 'string' ? [{ type: 'text', text: c }] : Array.isArray(c) ? [...c] : [], pics = r.type === 'user' ? pictures(c) : 0; let told = false;
    if (pics && !parts.some((x) => x.type === 'text' && own(x.text))) parts.push({ type: 'text', text: 'Sent a picture' });
    for (const x of parts) {
      if (x.type === 'text') { const text = r.type === 'user' ? own(x.text) : String(x.text ?? '').trim(); if (text) { if (r.type === 'user') drop(queue.filter((q) => yours(text).includes(q.text))); if (r.type === 'user') for (const s of steps.values()) s.open = false; out.push({ kind: r.type === 'user' ? 'you' : 'said', at, text: r.type === 'user' ? yours(text) : cut(text, 12000), ...(pics && !told ? { pictures: pics } : {}) }); told = true; } }
      if (r.type === 'assistant' && x.type === 'tool_use' && /^(Agent|Task)$/.test(x.name)) sent.set(x.id, clip(x.input?.description, 80));
      if (r.type === 'user' && x.type === 'tool_result' && sent.has(x.tool_use_id)) { const h = /\bagentId: ([\w-]{1,64})/.exec(textOf(x.content))?.[1]; if (h) helpers.set(h, sent.get(x.tool_use_id)); }
      if (r.type === 'assistant' && x.type === 'tool_use') { const s = { kind: 'step', at, does: kindOf(x.name, x.input), file: String(x.input?.file_path ?? x.input?.notebook_path ?? ''), text: stepOf(x.name, x.input) ?? (x.name === 'AskUserQuestion' ? 'Asked you a question' : x.name), command: x.name === 'Bash' || x.name === 'PowerShell' ? cut(String(x.input?.command ?? ''), 600) : '', output: '', failed: false, open: true }; steps.set(x.id, s); out.push(s); }
      if (r.type === 'user' && x.type === 'tool_result') { const s = steps.get(x.tool_use_id); if (!s) continue; s.open = false; s.failed = x.is_error === true; if (s.command || s.failed) s.output = textOf(x.content).trim().split('\n').slice(-8).join('\n').slice(-800); }
    }
  }
  for (const x of out) if (x.kind === 'agent') x.from = helpers.get(x.from) ?? '';
  return out.slice(-most);
}
/** The feed of one session, from the end of its transcript; empty when it has none. */
const fed = new Map(); // The page asks every few seconds: a transcript that did not grow is not read again
export function readFeed(id, { home = CLAUDE() } = {}) {
  if (!/^[\w-]{1,64}$/.test(id)) return [];
  for (const d of list(join(home, 'projects'))) {
    const path = join(home, 'projects', d.name, `${id}.jsonl`); let fd;
    try {
      const { size, mtimeMs } = statSync(path), mark = `${path} ${size} ${mtimeMs}`, was = fed.get(id); if (was?.mark === mark) return was.feed; fd = openSync(path, 'r');
      for (let n = 524288; ; n *= 4) { const b = Buffer.alloc(Math.min(n, size)), got = readSync(fd, b, 0, b.length, Math.max(0, size - n)), feed = feedOf(b.toString('utf8', 0, got).split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } })); if (feed.length >= 40 || n >= size || n > 3e7) { fed.set(id, { mark, feed }); return feed; } }
    } catch { /* not in this folder */ } finally { if (fd !== undefined) closeSync(fd); }
  }
  return [];
}

const RANK = ['needs', 'test', 'build', 'read', 'rest'];
/** Where a session stands. One that finished its turn needs you, until you put it to rest or eight hours pass. */
export function stateOf({ status, kind, question, since, id }, { seen = {}, now = Date.now() } = {}) {
  if (status === 'ended') return 'rest';
  if (question || status === 'waiting') return 'needs';
  if (status === 'busy') return kind;
  return (seen[id] ?? 0) >= since || now - since > 8 * HOUR ? 'rest' : 'needs';
}

const cache = new Map();
/** Every session of the last `days` days, the running ones first. Transcripts that did not change are not read again. */
export function readSessions({ home = CLAUDE(), days = 7, now = Date.now(), isAlive = alive, seen = {} } = {}) {
  const run = new Map(runningSessions({ home, isAlive }).map((s) => [s.id, s])), out = [];
  for (const d of list(join(home, 'projects'))) {
    if (!d.isDirectory()) continue;
    for (const f of list(join(home, 'projects', d.name))) {
      if (!f.isFile() || !f.name.endsWith('.jsonl')) continue;
      const id = f.name.slice(0, -6), path = join(home, 'projects', d.name, f.name), live = run.get(id);
      try {
        const st = statSync(path); if (!live && now - st.mtimeMs > days * 24 * HOUR) continue;
        const mark = `${st.mtimeMs}:${st.size}`; let t = cache.get(path); if (t?.mark !== mark) { t = { mark, ...readTranscript(path) }; cache.set(path, t); }
        if (!t.folder || (!live && !t.title && !t.asked)) continue; run.delete(id); // Opened and never used
        const s = { id, status: live?.status ?? 'ended', since: live?.since ?? st.mtimeMs, kind: t.kind, question: live ? t.question : null };
        out.push({ id, title: t.title || live?.name || titleOf(t.first || t.asked) || 'New session', folder: t.folder, live: !!live, app: live?.app ?? '', since: s.since, state: stateOf(s, { seen, now }), asked: t.asked, steps: t.steps, said: t.said, question: s.question, asks: !!s.question || s.status === 'waiting', thinks: s.status === 'busy' && t.thinks, last: t.last, model: t.model, effort: t.effort, mode: t.mode });
      } catch { /* gone since it was listed */ }
    }
  }
  for (const s of run.values()) out.push({ id: s.id, title: s.name || 'New session', folder: s.folder, live: true, app: s.app, since: s.since, state: s.status === 'busy' ? 'read' : 'rest', asked: '', steps: [], said: '', question: null }); // Nothing said yet
  return out;
}

/**
 * One entry per folder. A tool stands where its work is: a session that waits for you must not hide one that is
 * running. `needs` says how many wait; only a tool with nothing running stands at "needs you".
 */
export function toolsFrom(sessions, platform = process.platform) {
  const by = new Map(), rank = (s) => RANK.indexOf(s.state);
  for (const s of sessions) { const k = folderKey(s.folder, platform); if (!by.has(k)) by.set(k, { key: k, folder: s.folder, name: basename(s.folder.replace(/\\/g, '/')) || s.folder, sessions: [] }); by.get(k).sessions.push(s); }
  for (const t of by.values()) { t.sessions.sort((a, b) => rank(a) - rank(b) || Number(b.live) - Number(a.live) || b.since - a.since); t.needs = t.sessions.filter((s) => s.state === 'needs').length; t.state = (t.sessions.find((s) => s.state !== 'needs' && s.state !== 'rest') ?? t.sessions[0]).state; }
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name) || a.key.localeCompare(b.key));
}
