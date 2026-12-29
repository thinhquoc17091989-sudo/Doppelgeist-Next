/**
 * The backlog: what a person wants done in each tool, with the background a session needs to start on it weeks
 * later. It is the person's own and not the project's: ~/.doppelgeist/backlog, one file per item, because the
 * page and every running session (mcp/backlog.mjs) write here at the same time.
 * This file is copied beside that tool (dev/backlog-tool.mjs), so it needs nothing but Node.
 */
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

export const DIR = () => join(homedir(), '.doppelgeist', 'backlog');
export const KINDS = ['idea', 'bug', 'task'], LANES = ['idea', 'next', 'run', 'done'];
const ID = /^[0-9a-f-]{36}$/, PICTURE = /^[0-9a-f-]{36}\.(png|jpeg|webp)$/;
/** Two spellings of one Windows folder are the same folder (dev/sessions.mjs, the same). */
export const keyOf = (dir, platform = process.platform) => { const d = resolve(dir).replace(/[\\/]+$/, ''); return platform === 'win32' ? d.replace(/\//g, '\\').toLowerCase() : d; };

const line = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n), text = (v, n = 6000) => (typeof v === 'string' ? v.replace(/\r/g, '').trim().slice(0, n) : '');
const many = (v, n = 30) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split('\n') : []).map((x) => text(x, 1000)).filter(Boolean).slice(0, n);
/** Every field an item can have, and what is let into it. Nothing else is kept. */
const FIELDS = {
  title: (v) => line(v, 160), kind: (v) => (KINDS.includes(v) ? v : 'idea'), want: text, why: text, happens: text, should: text, done_when: text,
  steps: many, tried: many, decided: many, open: many, files: many, quote: (v) => text(v, 1000),
  rejected: (v) => (Array.isArray(v) ? v : []).map((x) => (typeof x === 'string' ? { what: text(x, 500), why: '' } : { what: text(x?.what, 500), why: text(x?.why, 500) })).filter((x) => x.what).slice(0, 30),
};
/** The fields of `o` that an item has, cleaned. */
export const fieldsOf = (o) => Object.fromEntries(Object.entries(FIELDS).flatMap(([k, clean]) => (o?.[k] === undefined ? [] : [[k, clean(o[k])]])));
const empty = () => fieldsOf(Object.fromEntries(Object.keys(FIELDS).map((k) => [k, k === 'kind' ? 'idea' : ''])));

function write(item, dir) { mkdirSync(dir, { recursive: true }); const f = join(dir, `${item.id}.json`), tmp = `${f}.${randomUUID().slice(0, 8)}.new`; writeFileSync(tmp, `${JSON.stringify(item, null, 2)}\n`); renameSync(tmp, f); return item; }
export function readItem(id, dir = DIR()) {
  if (!ID.test(String(id))) return null;
  try { const o = JSON.parse(readFileSync(join(dir, `${id}.json`), 'utf8')); if (typeof o.folder !== 'string' || !o.folder) return null;
    return { ...empty(), ...fieldsOf(o), id, folder: o.folder, key: keyOf(o.folder), lane: LANES.includes(o.lane) ? o.lane : 'idea', order: Number(o.order) || 0, at: Number(o.at) || 0, finished: Number(o.finished) || 0, fresh: o.fresh === true, arch: o.arch === true, chat: line(o.chat, 64), chat_title: line(o.chat_title, 160), sessions: (Array.isArray(o.sessions) ? o.sessions : []).filter((s) => /^[\w-]{1,64}$/.test(s?.id)).map((s) => ({ id: s.id, at: Number(s.at) || 0, ...(s.paste === true ? { paste: true } : {}) })), pictures: (Array.isArray(o.pictures) ? o.pictures : []).filter((p) => PICTURE.test(p)) };
  } catch { return null; } // Gone, or edited by hand into something else
}
/** Every item, in the order the board shows them. */
export function readBacklog(dir = DIR()) { let l = []; try { l = readdirSync(dir); } catch { return []; } return l.filter((f) => f.endsWith('.json')).map((f) => readItem(f.slice(0, -5), dir)).filter(Boolean).sort((a, b) => a.order - b.order || a.at - b.at); }

const last = (folder, lane, dir) => Math.max(0, ...readBacklog(dir).filter((i) => i.key === keyOf(folder) && i.lane === lane).map((i) => i.order)) + 1;
/** Adds one item. Without a title there is none, and it answers null. */
export function addItem(o, { folder, lane = 'idea', chat = '', chat_title = '', fresh = false, arch = false, pictures = [], dir = DIR(), now = Date.now() }) {
  const f = { ...empty(), ...fieldsOf(o) }; if (!f.title || !folder) return null; const files = pictures.map((p) => { const n = `${randomUUID()}.${p.type.slice(6)}`; mkdirSync(join(dir, 'pictures'), { recursive: true }); writeFileSync(join(dir, 'pictures', n), Buffer.from(p.data, 'base64')); return n; });
  return write({ id: randomUUID(), folder, lane, order: last(folder, lane, dir), at: now, fresh, arch, chat, chat_title, sessions: [], pictures: files, ...f }, dir);
}
/** Changes what an item says. */
export function changeItem(id, o, dir = DIR()) { const i = readItem(id, dir), f = fieldsOf(o); if (!i) return null; if (f.title === '') delete f.title; return write({ ...i, ...f }, dir); }
/** Moves an item to a lane: before another one, or to its end. */
export function moveItem(id, lane, { before = '', folder = '', dir = DIR(), now = Date.now() } = {}) {
  const i = readItem(id, dir); if (!i || !LANES.includes(lane)) return null; const to = { ...i, lane, fresh: false, finished: lane === 'done' ? now : 0, ...(folder ? { folder, key: keyOf(folder) } : {}) };
  const l = readBacklog(dir).filter((x) => x.key === to.key && x.lane === lane && x.id !== id), at = l.findIndex((x) => x.id === before); l.splice(at < 0 ? l.length : at, 0, to); l.forEach((x, n) => { if (x === to || x.order !== n + 1) write({ ...x, order: n + 1 }, dir); }); return readItem(id, dir);
}
export function keepItem(id, dir = DIR()) { const i = readItem(id, dir); return i && write({ ...i, fresh: false }, dir); }
/** Remembers the session an item was given to. */
export function handOver(id, session, { dir = DIR(), now = Date.now(), paste = false } = {}) { const i = readItem(id, dir); return i && write({ ...i, lane: 'run', fresh: false, finished: 0, sessions: [...i.sessions.filter((s) => s.id !== session), { id: session, at: now, ...(paste ? { paste: true } : {}) }].slice(-20) }, dir); }
export function removeItem(id, dir = DIR()) { const i = readItem(id, dir); if (!i) return false; rmSync(join(dir, `${id}.json`), { force: true }); for (const p of i.pictures) rmSync(join(dir, 'pictures', p), { force: true }); return true; }
/** Where a picture of an item lies, for a message that is pasted by hand. */
export const picturePath = (name, dir = DIR()) => join(dir, 'pictures', name);
/** A picture of an item, as it was added. */
export function pictureOf(name, dir = DIR()) { const m = PICTURE.exec(name), f = join(dir, 'pictures', name); return m && existsSync(f) ? { type: `image/${m[1]}`, body: readFileSync(f) } : null; }

/** What a bug or an idea still misses before a session can start on it without guessing. */
export const missing = (i) => (i.arch ? '' : i.kind === 'bug' && !i.steps.length ? 'how to make it happen' : i.kind !== 'bug' && !i.want && !i.why ? 'what you want' : '');

/** An item in words: the first message of the session that starts on it. It has to make sense without the chat it came from. */
export function briefOf(i, now = Date.now()) {
  const out = [`${i.kind[0].toUpperCase()}${i.kind.slice(1)}: ${i.title}`], put = (h, v) => { if (v?.length) out.push(Array.isArray(v) ? `${h}:\n${v.map((x) => `- ${typeof x === 'string' ? x : x.why ? `${x.what} (${x.why})` : x.what}`).join('\n')}` : `${h}: ${v}`); };
  put('What I want', i.want); put('Why', i.why); put('What happens', i.happens); put('What should happen', i.should); put('How to make it happen', i.steps); put('Already tried', i.tried); put('Decided', i.decided); put('Rejected, do not propose it again', i.rejected); put('Still open, ask me', i.open); put('Files', i.files); put('Done when', i.done_when); put('In my words', i.quote);
  const days = Math.floor((now - i.at) / 864e5), gap = missing(i); if (gap) out.push(`Not written down yet: ${gap}. Ask me when you need it.`);
  out.push(days < 1 ? 'This comes from my backlog. When you are done, tell me in short what changed and how to check it.' : `This was written ${days === 1 ? 'yesterday' : `${days} days ago`}. First check that it still fits the code as it is now, and tell me if it does not. When you are done, tell me in short what changed and how to check it.`); return out.join('\n\n');
}
