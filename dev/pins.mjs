/**
 * Pins: parts of a chat a person wants to come back to, in ~/.doppelgeist/pins.json. A pin keeps the words it was set
 * on, so it can still be read when the chat has grown past it or is gone.
 */
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export const FILE = () => join(homedir(), '.doppelgeist', 'pins.json');
const MOST = 500, ID = /^[\w-]{1,64}$/, KINDS = ['you', 'said', 'peer', 'agent', 'sum', 'file'];
const line = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

function read(file) {
  let raw; try { raw = readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
  return JSON.parse(raw).pins.filter((p) => ID.test(p?.id)); // A damaged file is reported, never written over
}

/** Answers POST /api/ghosts/pins: { pins } as they are now, or { hint }. */
export function pinsAct(body, { tools, file = FILE(), now = Date.now() } = {}) {
  let pins = read(file);
  const keep = () => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(`${file}.new`, JSON.stringify({ pins })); renameSync(`${file}.new`, file); };
  // A chat that is still there goes by the name it has now, and can be opened
  const told = () => ({ pins: pins.map((p) => { const t = tools.find((x) => x.sessions.some((s) => s.id === p.session)), s = t?.sessions.find((x) => x.id === p.session); return { ...p, tool: t?.name ?? p.tool, chat: s?.title ?? p.chat, here: !!s }; }) });
  if (body.op === 'list') return told();
  if (body.op === 'add') {
    const n = body.pin ?? {}, t = tools.find((x) => x.sessions.some((s) => s.id === n.session)), s = t?.sessions.find((x) => x.id === n.session); if (!s) return { hint: 'That session is gone.' };
    const pin = { session: s.id, kind: KINDS.includes(n.kind) ? n.kind : 'said', at: Number(n.at) || 0, part: Number.isInteger(n.part) ? n.part : -1, file: String(n.file ?? '').slice(0, 500), words: n.words === true, name: line(n.name, 120) || 'Pinned', text: String(n.text ?? '').trim().slice(0, 4000) };
    if (pins.some((p) => ['session', 'kind', 'at', 'part', 'file'].every((k) => p[k] === pin[k]) && p.words === pin.words && (!pin.words || p.text === pin.text))) return told();
    if (pins.length >= MOST) return { hint: `There are ${MOST} pins already. Remove one first.` };
    pins.push({ id: randomUUID(), ...pin, tool: t.name, chat: s.title, made: now }); keep(); return told();
  }
  const p = pins.find((x) => x.id === body.id); if (!p) return { hint: 'That pin is gone.' };
  if (body.op === 'rename') { p.name = line(body.name, 120) || p.name; keep(); return told(); }
  if (body.op === 'remove') { pins = pins.filter((x) => x !== p); keep(); return told(); }
  return { hint: 'That did not work.' };
}
