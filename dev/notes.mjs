/**
 * The notes beside a session on full screen: a few per project, or per session, in ~/.doppelgeist/notes.
 * One note is saved at a time, with the number of the version it started from: two windows never write over each
 * other, the later one is kept as a copy.
 */
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { picturesOf } from './chat.mjs';

export const DIR = () => join(homedir(), '.doppelgeist', 'notes');
const MOST = 200, LONG = 1e6, ID = /^[\w-]{1,64}$/, PICTURE = /^[a-f0-9]{24}\.(png|jpeg|webp)$/;

/** A picture is a file of its own, named after what it shows; the note only names it. */
function keepPicture(picture, dir, now) {
  const p = picturesOf([picture])?.[0]; if (!p) return { hint: 'That picture could not be kept. PNG, JPEG and WebP fit.' };
  const body = Buffer.from(p.data, 'base64'), name = `${createHash('sha256').update(body).digest('hex').slice(0, 24)}.${p.type.slice(6)}`;
  mkdirSync(join(dir, 'pictures'), { recursive: true }); writeFileSync(join(dir, 'pictures', name), body); return { name };
}
export function notePicture(name, dir = DIR()) { const m = PICTURE.exec(name), f = join(dir, 'pictures', name); return m && existsSync(f) ? { type: `image/${m[1]}`, body: readFileSync(f) } : null; }
/** Pictures no note names any more go, a day after they came: until then Ctrl+Z can bring one back. */
function sweep(dir, now) {
  const at = join(dir, 'pictures'); if (!existsSync(at)) return;
  const named = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
  for (const f of readdirSync(at)) if (PICTURE.test(f) && !named.includes(f) && now - statSync(join(at, f)).mtimeMs > 864e5) rmSync(join(at, f), { force: true });
}

/** Whose notes: the project's folder, or one session. */
function scope(body, tools) {
  const id = String(body.id ?? ''), fresh = id.startsWith('new:'), t = tools.find((x) => (fresh ? x.key === id.slice(4) : x.sessions.some((s) => s.id === id)));
  if (!t) return null;
  if (body.of === 'session') return fresh ? null : `session ${id}`;
  return `folder ${process.platform === 'win32' ? resolve(t.folder).toLowerCase() : resolve(t.folder)}`;
}
function read(file) {
  let raw; try { raw = readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
  return JSON.parse(raw).notes.filter((n) => ID.test(n?.id)); // A damaged file is reported, never written over
}

export function notesAct(body, { tools, dir = DIR(), now = Date.now() } = {}) {
  const of = scope(body, tools); if (!of) return { hint: 'That session is gone.' };
  const file = join(dir, `${createHash('sha256').update(of).digest('hex').slice(0, 24)}.json`), notes = read(file);
  const keep = () => { mkdirSync(dir, { recursive: true }); writeFileSync(`${file}.new`, JSON.stringify({ of, notes })); renameSync(`${file}.new`, file); };
  const at = notes.findIndex((n) => n.id === body.note?.id), old = notes[at];
  if (body.op === 'read') return { notes };
  if (body.op === 'picture') return keepPicture(body.picture, dir, now);
  if (body.op === 'save') {
    const n = body.note ?? {}; if (!ID.test(n.id) || typeof n.html !== 'string') return { hint: 'That note could not be read.' };
    if (n.html.length > LONG) return { hint: 'That note is too long to save. Put part of it in a new one.' };
    const title = String(n.title ?? '').slice(0, 200), changed = old && old.rev !== body.rev && (old.html !== n.html || old.title !== title);
    if ((!old || changed) && notes.length >= MOST) return { hint: `There are ${MOST} notes here already. Delete one first.` };
    if (!old) { notes.push({ id: n.id, title, html: n.html, rev: 1, at: now }); keep(); return { rev: 1 }; }
    if (changed) { notes.splice(at + 1, 0, { id: randomUUID(), title: `${title} (other copy)`.slice(0, 200), html: n.html, rev: 1, at: now }); keep(); return { copy: true }; }
    Object.assign(old, { title, html: n.html, rev: old.rev + 1, at: now }); keep(); return { rev: old.rev };
  }
  if (!old) return { hint: 'That note is gone.' };
  if (body.op === 'remove') { if (old.rev !== body.rev) return { hint: 'It was changed in another window. Look once more.' }; notes.splice(at, 1); keep(); try { sweep(dir, now); } catch { /* next time */ } return {}; }
  if (body.op === 'up') { if (at > 0) { notes.splice(at - 1, 2, old, notes[at - 1]); keep(); } return {}; }
  return { hint: 'That did not work.' };
}
