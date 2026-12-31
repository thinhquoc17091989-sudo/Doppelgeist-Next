/**
 * Chatting with a session from the watch window. Doppelgeist runs Claude Code itself, in the tool's folder, and
 * talks to it line by line (its stream-json mode). A session that something else runs is never touched: two
 * programs writing one session would mix up its history.
 *
 * Claude asks before every command and every file change, whatever the person's own rules already allow (ASK),
 * until the person chooses Auto for that session: then Claude Code's own auto mode decides what needs asking.
 *
 * Mode, model and effort change while it works. That is why ASK is given once it runs: rules given on the command
 * line cannot be taken back, and these have to go when the person chooses Auto.
 */
import { TASKKILL } from '../bin/system-program.mjs';
import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { ownTool } from './backlog-tool.mjs';
import { yours } from './sessions.mjs';

const ASK = { permissions: { ask: ['Bash', 'PowerShell', 'Edit', 'Write', 'NotebookEdit'] } }, NO_AUTO = 'Auto is not available for this session, so it asks you.';
/** Saving to the person's own backlog needs no permission: what comes in is marked as new there (mcp/backlog.mjs). */
const FREE = ['--allowedTools', 'mcp__doppelgeist-backlog'];
/** Nor do the architecture tools, in a session the review page started: they check a proposal and hand it over for review. */
const DESIGN = ['mcp__doppel-drift'];
/** The model and the effort a person chose, as Claude Code takes them; nothing else gets through, and without a choice it decides. */
const MODELS = ['fable', 'opus', 'sonnet', 'haiku'], EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
const withOf = ({ model, effort } = {}) => [...(MODELS.includes(model) ? ['--model', model] : []), ...(EFFORTS.includes(effort) ? ['--effort', effort] : [])];
/** The model and the effort in such a list. */
const howOf = (l) => Object.fromEntries(['model', 'effort'].map((k) => [k, l.includes(`--${k}`) ? l[l.indexOf(`--${k}`) + 1] : undefined]));
const IDLE = 30 * 60000, LONG = 20000, ANSWER = 60000;

/** Claude Code's own program: the newest one an editor's extension brought, or the one installed for the terminal. */
export function findClaude({ home = homedir(), platform = process.platform } = {}) {
  const exe = platform === 'win32' ? 'claude.exe' : 'claude', found = [];
  for (const editor of ['.vscode', '.vscode-insiders', '.kiro', '.cursor']) {
    let l = []; try { l = readdirSync(join(home, editor, 'extensions')); } catch { continue; }
    for (const d of l) { const v = /^anthropic\.claude-code-(\d+)\.(\d+)\.(\d+)/.exec(d), p = join(home, editor, 'extensions', d, 'resources', 'native-binary', exe); if (v && existsSync(p)) found.push([v.slice(1).map(Number), p]); }
  }
  found.sort(([a], [b]) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2]); const own = join(home, '.local', 'bin', exe);
  return found[0]?.[1] ?? (existsSync(own) ? own : null);
}

/** The sessions Doppelgeist runs now, and why one that ended did so. */
const chats = new Map(), notes = new Map();
export const isChat = (id) => chats.has(id);
/** What it said at the end of its last turn. */
export const replyOf = (id) => chats.get(id)?.reply ?? '';

/** Characters that change how a line reads without being seen are written out: what you allow is what you see. */
const plainly = (s) => String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, (c) => (c === '\r' ? '' : `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`));
const cut = (s) => (s.length > LONG ? `${s.slice(0, LONG)}\n… ${s.length - LONG} more characters are not shown` : s);
/** One request in full, for the person to decide on. */
export function askOf(rid, tool, input = {}) {
  if (tool === 'AskUserQuestion') return { rid, questions: (Array.isArray(input.questions) ? input.questions : []).map((q) => ({ text: plainly(q.question), many: q.multiSelect === true, options: (Array.isArray(q.options) ? q.options : []).map((o) => ({ label: plainly(o.label), about: plainly(o.description) })) })) };
  const path = input.file_path ?? input.notebook_path, [title, detail] = tool === 'Bash' || tool === 'PowerShell' ? ['Run this command?', input.command]
    : tool === 'Write' ? [`Write ${path}?`, input.content] : tool === 'Edit' ? [`Change ${path}?`, `Replace${input.replace_all ? ' everywhere' : ''}:\n${input.old_string}\n\nWith:\n${input.new_string}`]
      : tool === 'ExitPlanMode' ? ['Start this plan?', input.plan] : [`Use ${tool}?`, JSON.stringify(input, null, 2)];
  return { rid, title: plainly(title), detail: cut(plainly(detail)) };
}

/** What the window shows of one session, beside its transcript. */
export const chatOf = (id) => { const c = chats.get(id); return { mine: !!c, mode: c?.mode, busy: !!c?.busy, later: !!c?.change, waiting: c?.waiting.length ?? 0, asks: c ? [...c.asks.values()].map((a) => askOf(a.rid, a.tool, a.input)) : [], note: notes.get(id) ?? '' }; };
/** A session's feed with what you sent since and it has not read yet. The transcript names such a message only once it is read. */
export function withWaiting(id, feed) {
  const l = (chats.get(id)?.waiting ?? []).filter((w) => !feed.some((x) => x.kind === 'you' && x.at >= w.at - 1000 && x.text === (w.text || 'Sent a picture')));
  return l.length ? [...feed, ...l.map((w) => ({ kind: 'you', at: w.at, text: w.text || 'Sent a picture', waits: true, ...(w.pictures ? { pictures: w.pictures } : {}) }))] : feed;
}
/** Marks the sessions run here. One that waits for a permission needs you. */
export function withChats(sessions) {
  const new1 = [...chats.values()].filter((c) => !sessions.some((s) => s.id === c.id)).map((c) => ({ id: c.id, title: 'New session', folder: c.folder, live: true, app: '', since: c.at, state: 'read', asked: '', steps: [], said: '', question: null })); // Started a moment ago
  return [...sessions, ...new1].map((s) => { const c = chats.get(s.id); if (!c) return s; const a = [...c.asks.values()][0], ask = a && askOf(a.rid, a.tool, a.input); return { ...s, chat: true, ...(ask ? { state: 'needs', question: s.question ?? { text: ask.title ?? ask.questions[0]?.text ?? 'It asks you something.', options: [] } } : {}) }; });
}

export function env() { const e = { ...process.env }; for (const k of Object.keys(e)) if (/^(ELECTRON_|VSCODE_|CLAUDECODE$|CLAUDE_PID$|CLAUDE_EFFORT$|CLAUDE_AGENT_SDK_|CLAUDE_CODE_(SESSION|CHILD|ENTRYPOINT|MESSAGING|SSE_PORT|EXECPATH|HOST|STARTER))/.test(k)) delete e[k]; return e; } // What belongs to the session Doppelgeist itself may have been started from

function begin(id, folder, resume, [exe, ...first], mode, extra, design) {
  const p = spawn(exe, [...first, '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--replay-user-messages', '--permission-prompt-tool', 'stdio', ...ownTool(), ...FREE, ...(design ? DESIGN : []), ...extra, '--permission-mode', mode === 'auto' ? 'auto' : 'manual', resume ? '--resume' : '--session-id', id], { cwd: folder, env: env(), windowsHide: true, stdio: 'pipe' });
  const c = { id, folder, p, mode, how: howOf(extra), replies: new Map(), busy: false, at: Date.now(), stopping: false, asks: new Map(), waiting: [], timer: null, err: '' }; chats.set(id, c); notes.delete(id);
  c.send = (o) => { if (p.stdin.writable) p.stdin.write(`${JSON.stringify(o)}\n`); };
  // Tells the running program something, and gets its answer: { subtype: 'success' or 'error' }. No answer is an error too
  c.control = (request) => new Promise((r) => { const rid = randomUUID(), t = setTimeout(() => { c.replies.delete(rid); r({ subtype: 'error' }); }, ANSWER); t.unref?.(); c.replies.set(rid, (a) => { clearTimeout(t); r(a); }); c.send({ type: 'control_request', request_id: rid, request }); });
  c.rest = () => { clearTimeout(c.timer); c.timer = setTimeout(() => void leave(id), IDLE); c.timer.unref?.(); }; // Left alone it ends, so the session can be opened elsewhere
  c.gone = new Promise((done) => {
    const over = (why) => { for (const r of c.replies.values()) r({ subtype: 'gone' }); c.replies.clear(); if (chats.get(id) === c) chats.delete(id); clearTimeout(c.timer); clearTimeout(c.settle); const lost = c.waiting.map((w) => `“${w.text.slice(0, 200)}”`).join(' '); if ((why || lost) && !c.leaving) notes.set(id, `${why || 'Claude Code stopped.'}${lost ? ` It had not read this yet, send it again: ${lost}` : ''}`); done(); };
    p.once('error', (e) => over(`Claude Code did not start: ${e.message}`)); p.once('exit', (code) => over(code ? c.err || `Claude Code stopped (code ${code}).` : ''));
  });
  p.stdin.on('error', () => {}); p.stderr.on('data', (d) => { const t = String(d).trim(); if (t) c.err = t.slice(-400); });
  /** The turn is over and nothing waits: only now may it rest, or start anew with another model. */
  const idle = () => { c.waiting = []; c.busy = false; c.rest(); if (c.change) void leave(id); };
  createInterface({ input: p.stdout }).on('line', (l) => {
    let m; try { m = JSON.parse(l); } catch { return; }
    if (m.type === 'control_cancel_request') c.asks.delete(m.request_id);
    if (m.type === 'control_response') { const r = c.replies.get(m.response?.request_id); c.replies.delete(m.response?.request_id); r?.(m.response); }
    if (m.type === 'control_request') {
      if (m.request?.subtype === 'can_use_tool') c.asks.set(m.request_id, { rid: m.request_id, tool: String(m.request.tool_name), input: m.request.input ?? {} });
      else c.send({ type: 'control_response', response: { subtype: 'error', request_id: m.request_id, error: 'Not supported here.' } });
    }
    if (m.type === 'user' && m.uuid) c.waiting = c.waiting.filter((w) => w.uuid !== m.uuid); // It has read this one
    if (m.type === 'system' && m.subtype === 'init') { c.busy = true; clearTimeout(c.settle); clearTimeout(c.timer); if (c.mode === 'auto' && m.permissionMode && m.permissionMode !== 'auto') { notes.set(id, NO_AUTO); void guard(c, true); } }
    if (m.type === 'result') { c.reply = typeof m.result === 'string' ? m.result : ''; c.asks.clear(); if (m.is_error && !c.stopping) notes.set(id, plainly(m.result || m.errors?.join(' ') || 'It stopped with an error.').slice(0, 400)); c.stopping = false; clearTimeout(c.settle); if (c.waiting.length) { c.settle = setTimeout(idle, 5000); c.settle.unref?.(); } else idle(); } // What waits is its next turn, which begins at once
  });
  if (mode !== 'auto') void guard(c, true); // Ahead of the first message
  return c;
}

/** Adds or takes away the rules that make it ask. A session that cannot be told to ask does not go on. */
async function guard(c, on) {
  const r = await c.control({ subtype: 'apply_flag_settings', settings: on ? ASK : { permissions: null } });
  if (on && r?.subtype === 'error' && !c.leaving) { notes.set(c.id, 'Claude Code could not be told to ask you first, so it was stopped. Update Claude Code, or choose Auto.'); c.p.kill(); }
}

/** The pictures of a message that can be sent: at most four, each a PNG, JPEG or WebP under 5 MB. Null when one is not. */
export function picturesOf(l) {
  if (l === undefined) return []; if (!Array.isArray(l) || l.length > 4) return null;
  return l.every((p) => /^image\/(png|jpeg|webp)$/.test(p?.type) && typeof p.data === 'string' && p.data.length > 0 && p.data.length < 5e6 && /^[A-Za-z0-9+/]+={0,2}$/.test(p.data)) ? l.map(({ type, data }) => ({ type, data })) : null;
}
/**
 * A short name for a session, made by the session itself: Claude Code titles it beside the work, keeps the title in its
 * transcript (VS Code reads it there too) and adds nothing to the chat. One small request, once, for a session begun here.
 */
const TITLE = (text) => `<request>\n${text.slice(0, 2000)}\n</request>\n\nThe title must have 4 words or fewer. Leave out filler words.`;
function nameIt(c, text) {
  if (!c.untitled || text.length < 20 || text.startsWith('/')) return; // "hi" says nothing to name it by: the next message may
  c.untitled = false; void c.control({ subtype: 'generate_session_title', description: TITLE(text), persist: true });
}
/** Sends a message. A closed session is continued here; `folder` alone starts a new one, and with `copy` it begins with all that session knows, which stays as it is. Returns { id } or { hint }. */
export function say({ id, folder, live = false, text, pictures, mode, model, effort, design = false, copy = '', quiet = false }, { claude = [findClaude()] } = {}) {
  const t = String(text ?? '').trim(), pics = picturesOf(pictures); if (!pics) return { hint: 'A picture could not be sent. Up to four fit, as PNG, JPEG or WebP.' }; if (!t && !pics.length) return { hint: 'Write a message first.' }; let c = id && chats.get(id);
  if (/^\/(clear|reset|new)(\s|$)/.test(t)) return { hint: 'To begin with an empty chat, start a new session. This one stays as it is.' }; // It would go on under another id
  if (c?.leaving) return { hint: 'One moment, it is changing over. Send it again.' };
  if (!c) {
    if (live) return { hint: 'This session is open somewhere else. Close it there first, or answer it there.' };
    if (!claude[0]) return { hint: 'Claude Code was not found. Install its VS Code extension first.' }; if (!existsSync(folder)) return { hint: `${folder} is gone.` };
    c = begin(id || randomUUID(), folder, !!id, claude, mode === 'auto' ? 'auto' : 'ask', [...withOf({ model, effort }), ...(!id && /^[0-9a-f][\w-]{0,63}$/i.test(copy) ? ['--resume', copy, '--fork-session'] : [])], design);
    c.untitled = !id && !design && !quiet; // A session of the architecture requests is named for what it does (dev/sessions.mjs)
  }
  const uuid = randomUUID(); if (c.busy) c.waiting.push({ uuid, text: yours(t), pictures: pics.length, at: Date.now() }); // Written while it works: read after its step, or as its next turn
  c.busy = true; clearTimeout(c.timer); notes.delete(c.id); c.send({ type: 'user', uuid, message: { role: 'user', content: [...pics.map((p) => ({ type: 'image', source: { type: 'base64', media_type: p.type, data: p.data } })), ...(t ? [{ type: 'text', text: t }] : [])] }, parent_tool_use_id: null, session_id: c.id }); nameIt(c, t); return { id: c.id };
}
/** Allows or refuses one request, or answers its questions. Returns why not, or null. */
export function decide({ id, rid, allow, answers }) {
  const c = chats.get(id), a = c?.asks.get(rid); if (!a) return 'It does not ask this any more.'; let res;
  if (allow !== true) res = { behavior: 'deny', message: 'The person refused this.' };
  else if (a.tool !== 'AskUserQuestion') res = { behavior: 'allow', updatedInput: a.input };
  else {
    const said = {}; for (const [i, q] of (a.input.questions ?? []).entries()) { const v = (Array.isArray(answers?.[i]) ? answers[i] : [answers?.[i]]).map((x) => (Number.isInteger(x) ? q.options?.[x]?.label : typeof x === 'string' ? x.trim() : '')).filter(Boolean); if (!v.length) return 'Answer every question first.'; said[q.question] = v.join(', '); }
    res = { behavior: 'allow', updatedInput: { ...a.input, answers: said } };
  }
  c.asks.delete(rid); c.send({ type: 'control_response', response: { subtype: 'success', request_id: rid, response: res } }); return null;
}
/**
 * Asks every time or auto, and the model and effort: told to the running session, so its next step already goes that
 * way. Only going back to your usual model or effort needs a new start, which is where those are read: it ends here
 * once it is idle, and the next message starts it anew. Returns why something could not be changed, or null.
 */
export async function setMode(id, mode, how) {
  const c = chats.get(id); if (!c || c.leaving) return null;
  const want = mode === 'auto' ? 'auto' : 'ask', { model, effort } = howOf(withOf(how));
  if (how && ((c.how.model && !model) || (c.how.effort && !effort))) c.change = true;
  if (c.change && !c.busy) return leave(id);
  let hint = null;
  const tell = async (request, failed) => { const r = await c.control(request); if (r?.subtype === 'error') { hint = failed; notes.set(id, failed); return false; } return r?.subtype === 'success'; };
  if (want !== c.mode) {
    c.mode = want; notes.delete(id);
    if (want === 'ask') await Promise.all([guard(c, true), c.control({ subtype: 'set_permission_mode', mode: 'default' })]);
    else if (await tell({ subtype: 'set_permission_mode', mode: 'auto' }, NO_AUTO)) { if (c.mode === 'auto') await guard(c, false); } // Only now, and only if nobody chose to be asked since
    else c.mode = 'ask';
  }
  if (c.change) return hint; // Its model and effort are read anew when it starts again
  if (model && model !== c.how.model) { const was = c.how.model; c.how.model = model; if (!await tell({ subtype: 'set_model', model }, 'That model could not be chosen for this session.')) c.how.model = was; }
  if (effort && effort !== c.how.effort) { const was = c.how.effort; c.how.effort = effort; if (!await tell({ subtype: 'apply_flag_settings', settings: { effortLevel: effort } }, 'That effort could not be chosen for this session.')) c.how.effort = was; }
  return hint;
}
/** Lets go of a session that was opened somewhere else as well: two programs writing one session split its history. */
export function yieldTo(running) {
  for (const c of chats.values()) { if (c.leaving || !running.some((r) => r.id === c.id && r.pid !== c.p.pid && r.app !== 'sdk-cli')) continue; c.change = true; if (!c.busy) void leave(c.id); }
}
export function stop(id) { const c = chats.get(id); if (!c) return 'Doppelgeist does not run this session.'; if (c.busy) { c.stopping = true; c.send({ type: 'control_request', request_id: randomUUID(), request: { subtype: 'interrupt' } }); } return null; }
/** Ends Doppelgeist's hold on a session; its history stays, and it can be continued anywhere. */
export async function leave(id, wait = 4000) {
  const c = chats.get(id); if (!c) return null; if (c.busy) return 'It is still working. Stop it first.';
  c.leaving = true; c.p.stdin.end(); const t = setTimeout(() => c.p.kill(), wait); await c.gone; clearTimeout(t); return null;
}
/** The server closes: nothing may go on working with nobody there to ask. */
export function endChats() { for (const c of chats.values()) { c.leaving = true; if (process.platform === 'win32' && c.p.pid) spawnSync(TASKKILL, ['/pid', String(c.p.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }); /* with the commands it runs */ else c.p.kill(); } }
process.once('exit', endChats);
