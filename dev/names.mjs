/**
 * A name a person gives a session. It goes where Claude Code keeps its own renames, as one more line at the end of
 * the transcript, so VS Code shows it as well. A session that runs may write its old name again, so the name is also
 * kept in ~/.doppelgeist/names.json, and holds until the session is renamed to something new somewhere else.
 */
import { appendFileSync, closeSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, renameSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const FILE = () => join(homedir(), '.doppelgeist', 'names.json'), MOST = 500;
function read(file) { try { const o = JSON.parse(readFileSync(file, 'utf8')); return new Map(Object.entries(o && typeof o === 'object' ? o : {}).filter(([, v]) => typeof v?.name === 'string' && Array.isArray(v.was))); } catch { return new Map(); } }

/** Every name a session has had here: an open tab may still show an older one. */
export function namesOf(id, file = FILE()) { const n = read(file).get(id); return n ? [n.name, ...n.was].filter((x) => typeof x === 'string' && x) : []; }

/** The sessions with the names people gave them. */
export function withNames(sessions, file = FILE()) {
  const names = read(file); if (!names.size) return sessions;
  return sessions.map((s) => { const n = names.get(s.id); return n && n.was.includes(s.title) ? { ...s, title: n.name } : s; });
}

/** Adds the name to the transcript; false when there is none yet, or its last line is still being written. */
function tell(id, name, live, home) {
  for (const d of readdirSync(join(home, 'projects'))) {
    const path = join(home, 'projects', d, `${id}.jsonl`); let st; try { st = statSync(path); } catch { continue; }
    const b = Buffer.alloc(1), fd = openSync(path, 'r'); try { readSync(fd, b, 0, 1, Math.max(0, st.size - 1)); } finally { closeSync(fd); } if (b[0] !== 10) return false;
    appendFileSync(path, `${JSON.stringify({ type: 'custom-title', customTitle: name, sessionId: id })}\n`);
    if (!live) utimesSync(path, st.atime, st.mtime); // A new name is not new work: it was active when it was
    return true;
  }
  return false;
}

/** Renames one session. Returns why not, or null. */
export function renameSession(body, { tools, names: file = FILE(), home = join(homedir(), '.claude') } = {}) {
  const id = String(body.id ?? ''), s = tools.flatMap((t) => t.sessions).find((x) => x.id === id); if (!s || !/^[\w-]{1,64}$/.test(id)) return 'That session is gone.';
  const name = String(body.name ?? '').replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim().slice(0, 100).trim(); if (!name) return 'Give it a name first.'; if (name === s.title) return null;
  const all = read(file), old = all.get(id); all.delete(id); all.set(id, { name, was: [...new Set([s.title, ...(old ? [old.name, ...old.was] : [])])].filter((x) => x !== name).slice(0, 20) });
  mkdirSync(dirname(file), { recursive: true }); writeFileSync(`${file}.new`, JSON.stringify(Object.fromEntries([...all].slice(-MOST)))); renameSync(`${file}.new`, file);
  try { tell(id, name, s.live, home); } catch { /* the name is kept here all the same */ } return null;
}
