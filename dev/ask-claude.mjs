/**
 * A request from the review page, given to Claude. It runs as a session of the project (dev/chat.mjs), so it is seen,
 * answered and stopped in Sessions like any other. One conversation per project takes the requests one after the other,
 * also after it was left idle or after a restart. A new one begins only when that one is gone, or open somewhere else.
 * It is the session that drew the project's map, and the one the chat beside the map talks to.
 *
 * The page waits for the notes a Kiro CLI's hooks leave: the request was taken, the turn is over. Claude Code's hooks
 * leave the same ones, but only when the project's hooks run, so what the hooks did not say is written here.
 */
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { keyOf, readBacklog } from './backlog.mjs';
import { chatOf, isChat, replyOf, say, setMode } from './chat.mjs';
import { folderKey, readFeed, runningSessions } from './sessions.mjs';
import { forClaude, setUpFor } from '../bin/which-ai.mjs';

const EVERY = 700;
export const NOT_SET_UP = 'This project is not set up for Claude yet. Press “Set up for Claude” beside where the request goes.';

/** Which conversation took each project's requests last, kept with the person's other Doppelgeist files. */
const FILE = () => process.env.DOPPELGEIST_DESIGN || join(homedir(), '.doppelgeist', 'design.json');
const read = (file) => { try { const o = JSON.parse(readFileSync(file, 'utf8')); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } };

/** Keeps `id` as the conversation about this project's architecture: the one that drew its map, or was chatted with about it. */
export function keepDesign(folder, id, file = FILE()) {
  try { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, `${JSON.stringify({ ...read(file), [folderKey(folder)]: id }, null, 2)}\n`); } catch { /* the next restart begins a new one */ }
}
/** The conversations that may be that one, best first: the one kept, then those the board's "Draw the architecture" went to. */
export function designIds(folder, { file = FILE(), backlog } = {}) {
  const drew = readBacklog(backlog).filter((i) => i.arch && i.key === keyOf(folder)).sort((a, b) => b.at - a.at).map((i) => i.sessions.at(-1)?.id);
  return [read(file)[folderKey(folder)], ...drew].filter((x) => typeof x === 'string' && x);
}

/** `tell` gets { id, state, ask?, note? } whenever the session changes: works, asks, done or failed. */
export function claudeFor(root, { claude, tell = () => {}, auto = () => false, home, file = FILE(), backlog } = {}) {
  let id = '', timer = null, last = '', since = 0;
  const options = claude ? { claude } : {}, note = (name, data) => { const f = join(root, '.doppel', name); let at = 0; try { at = statSync(f).mtimeMs; } catch { /* none yet */ } if (at >= since) return; mkdirSync(join(root, '.doppel'), { recursive: true }); writeFileSync(f, `${JSON.stringify({ at: new Date().toISOString(), ...data })}\n`); };
  const now = () => { if (!id) return null; const c = chatOf(id), ask = c.asks[0]; return { id, state: ask ? 'asks' : c.busy ? 'works' : c.note && !/^Auto is not available/.test(c.note) ? 'failed' : 'done', ...(ask ? { ask: ask.title ?? ask.questions?.[0]?.text ?? 'It asks you something.' } : {}), ...(c.note ? { note: c.note } : {}) }; };
  const look = () => {
    const s = now(), text = JSON.stringify(s); if (!s) return; if (text !== last) { last = text; tell(s); }
    if (s.state !== 'done' && s.state !== 'failed') return;
    clearInterval(timer); timer = null; if (s.state === 'failed' && !isChat(id)) keepDesign(root, '', file); note('cli-stopped.json', { reply: String(replyOf(id) || s.note || '').trim().slice(0, 400) });
  };
  /** The conversation to go on with: one kept on disk that is still there, and that nothing else writes to. */
  const before = () => {
    const where = home ? { home } : {}, elsewhere = new Set(runningSessions(where).map((x) => x.id));
    return designIds(root, { file, backlog }).find((was) => !elsewhere.has(was) && readFeed(was, where).length) ?? '';
  };
  return {
    now,
    /** Returns { where, session } or { hint }. */
    async send(request) {
      if (!setUpFor(root).claude) return { hint: NOT_SET_UP };
      const mine = read(file)[folderKey(root)] || id, known = mine && isChat(mine) ? mine : before(); // Another may have been chosen since: a map drawn anew
      const mode = auto() ? 'auto' : 'ask', text = forClaude(request); if (known && isChat(known) && !chatOf(known).busy) await setMode(known, mode); // Changed since: it is told
      const again = !!known && isChat(known), started = Date.now();
      const r = say({ id: known || undefined, folder: root, live: again, text, mode, design: true }, options); if (r.hint) return r;
      if (r.id !== read(file)[folderKey(root)]) keepDesign(root, r.id, file);
      id = r.id; since = started; last = ''; clearInterval(timer); timer = setInterval(look, EVERY); timer.unref?.();
      setTimeout(() => { if (id === r.id && isChat(id)) note('cli-ack.json', { prompt: text.slice(0, 300) }); }, 6000).unref?.(); look();
      return { where: 'Claude', session: id };
    },
    close() { clearInterval(timer); timer = null; },
  };
}
